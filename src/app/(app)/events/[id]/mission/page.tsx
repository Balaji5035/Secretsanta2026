"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useLiveRefresh } from "@/lib/hooks/useLiveRefresh";
import {
  Ban,
  Check,
  ExternalLink,
  Gift,
  Lightbulb,
  MailOpen,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { formatBudgetRange, formatCurrency } from "@/lib/utils/format";
import type {
  GiftConstraint,
  GiftProgressStatus,
  GiftRecommendation,
  WishlistItem,
} from "@/types/domain";

const PROGRESS_STEPS: Array<{ status: GiftProgressStatus; label: string }> = [
  { status: "NOT_STARTED", label: "Not started" },
  { status: "EXPLORING_IDEAS", label: "Exploring ideas" },
  { status: "GIFT_SELECTED", label: "Gift selected" },
  { status: "GIFT_PURCHASED", label: "Gift purchased" },
  { status: "GIFT_PREPARED", label: "Gift prepared" },
  { status: "READY_FOR_EXCHANGE", label: "Ready for exchange" },
  { status: "GIFT_DELIVERED", label: "Gift delivered" },
];

interface MissionData {
  assigned: boolean;
  first_time_opening?: boolean;
  conversation_id?: string | null;
  budget?: {
    currency_code: string;
    minimum_budget: number;
    maximum_budget: number;
  };
  recipient?: {
    display_name: string;
    nickname: string | null;
    avatar_url: string | null;
    bio: string | null;
    personality: { personality_type: string; preference_summary: string } | null;
    top_interests: string[];
    wishlist: WishlistItem[];
    constraints: GiftConstraint[];
  };
  mission_brief?: string;
  recommendations?: GiftRecommendation[];
  gift_progress?: GiftProgressStatus;
  sent_clues?: Array<{ id: string; clue_text: string; released_at: string | null }>;
}

export default function SecretMissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<MissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [progress, setProgress] = useState<GiftProgressStatus>("NOT_STARTED");
  const [clueText, setClueText] = useState("");
  const [sendingClue, setSendingClue] = useState(false);
  const [clueToast, setClueToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${id}/my-recipient`, { cache: "no-store" });
      if (res.ok) {
        const d: MissionData = await res.json();
        setData(d);
        if (d.gift_progress) setProgress(d.gift_progress);
        if (!d.first_time_opening) setEnvelopeOpened(true);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveRefresh(load, 10_000);

  const updateProgress = async (next: GiftProgressStatus) => {
    setProgress(next);
    await fetch(`/api/events/${id}/my-gift-progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
  };

  const submitClue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clueText.trim().length < 3) return;
    setSendingClue(true);
    try {
      const res = await fetch(`/api/events/${id}/clues`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clue_text: clueText, release_now: true }),
      });
      if (res.ok) {
        setClueText("");
        setClueToast("Mystery clue delivered to your recipient!");
        setTimeout(() => setClueToast(null), 3500);
        await load();
      }
    } finally {
      setSendingClue(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  if (!data?.assigned || !data.recipient) {
    return (
      <EmptyState
        icon={<Gift className="h-6 w-6" />}
        title="The Secret Draw hasn’t happened yet"
        description="Once the organiser seals and publishes the draw, your mystery envelope will appear right here."
        action={
          <Link href={`/events/${id}`}>
            <Button variant="secondary">Back to Circle</Button>
          </Link>
        }
      />
    );
  }

  // Animated Sealed Mystery Envelope on first reveal to Santa (FR-006)
  if (!envelopeOpened) {
    return (
      <div className="min-h-[65dvh] flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full rounded-[2rem] bg-forest-700 text-cream p-8 text-center space-y-6 shadow-elevated"
        >
          <div className="h-20 w-20 rounded-3xl bg-festive-gold/20 text-festive-gold mx-auto flex items-center justify-center">
            <MailOpen className="h-10 w-10" />
          </div>
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-festive-gold font-semibold">
              Top Secret · For Your Eyes Only
            </p>
            <h1 className="font-serif text-3xl font-bold text-white">
              Your Secret Mission Has Arrived
            </h1>
            <p className="text-sm text-cream/80">
              Tap below to break the wax seal and meet the person you’ll be delighting this Christmas.
            </p>
          </div>
          <Button
            variant="gold"
            size="lg"
            className="w-full"
            onClick={() => setEnvelopeOpened(true)}
          >
            <Sparkles className="h-5 w-5" /> Open Sealed Envelope
          </Button>
        </motion.div>
      </div>
    );
  }

  const { recipient, budget, recommendations = [], sent_clues = [] } = data;
  const currentStepIdx = PROGRESS_STEPS.findIndex((s) => s.status === progress);

  return (
    <div className="space-y-6">
      {/* Your Secret Mission Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-forest-700 text-cream p-6 sm:p-8 shadow-elevated space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge className="bg-festive-gold/25 text-festive-gold">
            <Sparkles className="h-3.5 w-3.5" /> Your Secret Mission
          </Badge>
          {budget && (
            <Badge className="bg-white/15 text-cream">
              Budget:{" "}
              {formatBudgetRange(
                budget.minimum_budget,
                budget.maximum_budget,
                budget.currency_code
              )}
            </Badge>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <Avatar
            name={recipient.display_name}
            src={recipient.avatar_url}
            size="xl"
          />
          <div className="space-y-1">
            <p className="text-xs text-cream/75">You are Secret Santa for</p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              {recipient.display_name}
            </h1>
            {recipient.personality && (
              <p className="text-sm font-medium text-festive-gold">
                {recipient.personality.personality_type}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white/10 p-4 text-sm text-cream/95 leading-relaxed border border-white/10">
          {data.mission_brief}
        </div>

        {recipient.top_interests.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {recipient.top_interests.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-cream/15 px-3 py-1 text-xs text-cream"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Link href={`/events/${id}/chat?tab=recipient`}>
            <Button variant="gold">
              <MessageCircle className="h-4 w-4" /> Ask {recipient.display_name.split(" ")[0]} Anonymously
            </Button>
          </Link>
        </div>
      </motion.div>

      {/* Gift Preparation Progress Tracker (FR-016) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink">
            My Gift Preparation Tracker
          </h2>
          <Badge tone="forest">
            {PROGRESS_STEPS[currentStepIdx]?.label ?? "Not started"}
          </Badge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PROGRESS_STEPS.map((s, idx) => {
            const done = idx <= currentStepIdx;
            return (
              <button
                key={s.status}
                onClick={() => updateProgress(s.status)}
                className={`rounded-2xl p-2.5 text-left text-xs font-medium border transition-all ${
                  done
                    ? "bg-forest-700 text-white border-forest-700"
                    : "bg-cream text-ink-muted border-forest-700/15 hover:border-forest-500"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] opacity-75">0{idx + 1}</span>
                  {done && <Check className="h-3.5 w-3.5 text-festive-gold" />}
                </div>
                {s.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Authorised Wishlist & Avoid List */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Gift className="h-5 w-5 text-forest-600" /> Their Shared Wishlist
          </h2>
          {recipient.wishlist.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No wishlist items shared yet. Try asking them a quick anonymous question!
            </p>
          ) : (
            <div className="space-y-2.5">
              {recipient.wishlist.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-cream p-3.5 border border-forest-700/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-ink">{item.item_name}</p>
                    {item.estimated_price != null && (
                      <Badge tone="gold">
                        {formatCurrency(item.estimated_price, item.currency_code)}
                      </Badge>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-xs text-ink-muted">{item.description}</p>
                  )}
                  {item.notes && (
                    <p className="text-xs text-forest-700">Note: {item.notes}</p>
                  )}
                  {item.product_url && (
                    <a
                      href={item.product_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-forest-600 hover:underline"
                    >
                      Reference link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card warm className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Ban className="h-5 w-5 text-festive-red" /> Constraints & Notes
          </h2>
          {recipient.constraints.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No specific avoid items or size notes listed.
            </p>
          ) : (
            <div className="space-y-2">
              {recipient.constraints.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl bg-cream-surface p-3 border border-forest-700/10"
                >
                  <Badge
                    tone={c.constraint_type === "DO_NOT_WANT" ? "red" : "forest"}
                    className="mb-1"
                  >
                    {c.constraint_type.replace(/_/g, " ")}
                  </Badge>
                  <p className="text-sm text-ink">{c.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Rule-Based Gift Recommendations (FR-010) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-festive-gold" /> Tailored Gift Ideas
          </h2>
          <Badge tone="neutral">Matched to Vibe & Budget</Badge>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-forest-700/10 bg-cream p-4 space-y-2 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <Badge tone="forest">{rec.category}</Badge>
                <h3 className="font-semibold text-sm text-ink">{rec.idea}</h3>
                <p className="text-xs text-ink-muted leading-relaxed">{rec.reason}</p>
              </div>
              <div className="pt-2 border-t border-forest-700/10 flex items-center justify-between text-[11px] text-forest-700 font-medium">
                <span>{rec.estimated_budget_range}</span>
                <span>{rec.matched_preference}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Drop a Mystery Clue for your Recipient (FR-012) */}
      <Card warm className="space-y-4">
        <div>
          <h2 className="font-serif text-xl font-bold text-ink">
            Drop a Mystery Clue About Yourself
          </h2>
          <p className="text-xs text-ink-muted">
            Help {recipient.display_name.split(" ")[0]} play Guess Your Santa—keep it fun and avoid sensitive personal details.
          </p>
        </div>

        <form onSubmit={submitClue} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <Input
              placeholder='e.g. "I drink way too much coffee and love sci-fi novels."'
              value={clueText}
              onChange={(e) => setClueText(e.target.value)}
            />
          </div>
          <Button type="submit" loading={sendingClue}>
            <Send className="h-4 w-4" /> Send Clue
          </Button>
        </form>

        {clueToast && (
          <p className="text-xs font-medium text-forest-700">{clueToast}</p>
        )}

        {sent_clues.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-muted">Clues you’ve sent:</p>
            {sent_clues.map((c, idx) => (
              <div
                key={c.id}
                className="rounded-xl bg-cream-surface px-3.5 py-2 text-xs text-ink border border-forest-700/10"
              >
                <strong>Clue #{idx + 1}:</strong> {c.clue_text}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}


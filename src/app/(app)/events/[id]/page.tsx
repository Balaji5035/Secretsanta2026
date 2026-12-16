"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLiveRefresh } from "@/lib/hooks/useLiveRefresh";
import {
  Camera,
  Flame,
  Gift,
  Megaphone,
  MessageCircle,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ProgressBar,
  Skeleton,
} from "@/components/ui/primitives";
import { Countdown } from "@/components/features/Countdown";
import { EVENT_STATUS_LABELS, hasActiveAssignments } from "@/lib/domain/event-lifecycle";
import { formatBudgetRange, formatDateTimeInTimezone } from "@/lib/utils/format";
import type { EventAnnouncement, EventRecord } from "@/types/domain";

interface CirclePayload {
  event: EventRecord;
  my_role: "ORGANISER" | "PARTICIPANT";
  my_points: number;
  participants: Array<{
    member_id: string;
    display_name: string;
    avatar_url: string | null;
    role: string;
    discovery_completed: boolean;
    is_me: boolean;
  }>;
  announcements: EventAnnouncement[];
  readiness_summary: {
    total_drawn: number;
    ready_count: number;
    ready_percentage: number;
  };
  server_now: string;
}

export default function CircleHubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<CirclePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/events/${id}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to load circle.");
      setData(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveRefresh(load, 10_000);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <h1 className="font-serif text-2xl font-bold text-festive-red">Access Denied</h1>
        <p className="text-sm text-ink-muted">{error || "Circle not found."}</p>
        <Link href="/home">
          <Button variant="secondary">Back to Home</Button>
        </Link>
      </Card>
    );
  }

  const { event, my_role, participants, announcements, readiness_summary } = data;
  const statusMeta = EVENT_STATUS_LABELS[event.status];
  const drawn = hasActiveAssignments(event.status);

  return (
    <div className="space-y-6">
      {/* Circle Header Banner */}
      <div className="rounded-3xl bg-forest-700 text-cream p-6 shadow-elevated space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge className="bg-festive-gold/25 text-festive-gold">
              {statusMeta.label}
            </Badge>
            <Badge className="bg-white/15 text-cream">
              {formatBudgetRange(
                event.minimum_budget,
                event.maximum_budget,
                event.currency_code
              )}
            </Badge>
          </div>
          {my_role === "ORGANISER" && (
            <Link href={`/events/${id}/organiser`}>
              <Button size="sm" variant="gold">
                <Settings className="h-4 w-4" /> Organiser Dashboard
              </Button>
            </Link>
          )}
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-2">
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              {event.name}
            </h1>
            {event.description && (
              <p className="text-sm text-cream/85 leading-relaxed">
                {event.description}
              </p>
            )}
            <p className="text-xs text-festive-gold pt-1">
              Your circle points: <strong>{data.my_points} pts</strong> ·{" "}
              {event.delivery_method} exchange
            </p>
          </div>
          <div className="md:col-span-5">
            <Countdown
              targetIso={drawn ? event.reveal_at : event.draw_at}
              serverNowIso={data.server_now}
              label={drawn ? "Grand Reveal Countdown" : "Secret Draw Countdown"}
            />
          </div>
        </div>
      </div>

      {/* Quick Action Hub */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { href: `/events/${id}/mission`, icon: Gift, label: "Secret Mission", highlight: drawn },
          { href: `/events/${id}/chat`, icon: MessageCircle, label: "Anon Chat", highlight: drawn },
          { href: `/events/${id}/mystery`, icon: Search, label: "Guess Santa", highlight: drawn },
          { href: `/events/${id}/challenges`, icon: Flame, label: "Challenges", highlight: false },
          { href: `/events/${id}/reveal`, icon: Sparkles, label: "Grand Reveal", highlight: event.status === "REVEALED" },
          { href: `/events/${id}/memories`, icon: Camera, label: "Memories", highlight: false },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} href={item.href}>
              <Card
                className={`p-4 text-center flex flex-col items-center gap-2 hover:shadow-elevated transition-all ${
                  item.highlight ? "border-festive-gold/50" : ""
                }`}
              >
                <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 dark:text-festive-gold flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-ink">{item.label}</span>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Aggregate Gift Readiness & Timeline */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Trophy className="h-5 w-5 text-festive-gold" /> Circle Gift Readiness
            </h2>
            <span className="text-sm font-bold text-forest-700 dark:text-festive-gold">
              {readiness_summary.ready_percentage}%
            </span>
          </div>
          <ProgressBar value={readiness_summary.ready_percentage} />
          <p className="text-xs text-ink-muted">
            {drawn
              ? `${readiness_summary.ready_count} of ${readiness_summary.total_drawn} Secret Santas have their gifts prepared or delivered.`
              : "Waiting for the organiser to seal the Secret Santa draw."}
          </p>
        </Card>

        <Card warm className="space-y-2.5">
          <h2 className="font-serif text-xl font-bold text-ink">Key Dates</h2>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Registration closes</span>
              <span className="font-medium text-ink">
                {formatDateTimeInTimezone(event.registration_deadline)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Secret Draw</span>
              <span className="font-medium text-ink">
                {formatDateTimeInTimezone(event.draw_at)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Gift Exchange</span>
              <span className="font-medium text-ink">
                {formatDateTimeInTimezone(event.gift_exchange_at)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Grand Reveal</span>
              <span className="font-semibold text-forest-700 dark:text-festive-gold">
                {formatDateTimeInTimezone(event.reveal_at)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Announcements */}
      {announcements.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-festive-red" /> Circle Announcements
          </h2>
          <div className="space-y-3">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl bg-cream-beige/60 p-4 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-sm text-ink">{a.title}</h3>
                  <span className="text-[11px] text-ink-muted">
                    {formatDateTimeInTimezone(a.created_at)}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{a.body}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Circle Participants */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Users className="h-5 w-5 text-forest-600" /> Circle Members ({participants.length})
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
          {participants.map((p) => (
            <div
              key={p.member_id}
              className="flex items-center gap-3 rounded-2xl border border-forest-700/10 bg-cream p-3"
            >
              <Avatar name={p.display_name} src={p.avatar_url} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink truncate">
                  {p.display_name} {p.is_me && "(You)"}
                </p>
                <p className="text-[11px] text-ink-muted">
                  {p.discovery_completed ? "✓ Gift vibe ready" : "Pending discovery"}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}


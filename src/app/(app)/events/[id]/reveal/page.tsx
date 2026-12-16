"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useLiveRefresh } from "@/lib/hooks/useLiveRefresh";
import {
  Camera,
  CheckCircle2,
  Gift,
  Heart,
  Lock,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { Countdown } from "@/components/features/Countdown";

interface RevealStatus {
  event_name: string;
  event_status: string;
  reveal_at: string;
  reveal_mode: string;
  server_now: string;
  authorised: boolean;
  reason?: string;
  is_organiser: boolean;
}

interface RevealedSantaPayload {
  santa: {
    display_name: string;
    nickname: string | null;
    avatar_url: string | null;
    bio: string | null;
  };
  guess_result: {
    guessed_name: string;
    confidence_score: number | null;
    correct: boolean;
    points_earned: number;
  } | null;
  appreciation_sent: boolean;
}

export default function GrandRevealPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [status, setStatus] = useState<RevealStatus | null>(null);
  const [revealed, setRevealed] = useState<RevealedSantaPayload | null>(null);
  const [unwrapping, setUnwrapping] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false); // Muted by default (FR-018)
  const [thanksText, setThanksText] = useState("");
  const [thanksSent, setThanksSent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${id}/reveal-status`, {
        cache: "no-store",
      });
      if (res.ok) setStatus(await res.json());
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useLiveRefresh(loadStatus, 10_000);

  const playGentleChime = () => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {
      // Ignore if AudioContext blocked
    }
  };

  const unwrapGiftBox = async () => {
    setUnwrapping(true);
    setError(null);
    try {
      // Fetches Santa identity ONLY now — never preloaded!
      const res = await fetch(`/api/events/${id}/my-santa`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Grand Reveal is still locked by the server.");
        return;
      }
      playGentleChime();
      setRevealed(data);
      setThanksSent(Boolean(data.appreciation_sent));
    } finally {
      setUnwrapping(false);
    }
  };

  const triggerOrganiserReveal = async () => {
    const res = await fetch(`/api/events/${id}/reveal/start`, { method: "POST" });
    if (res.ok) await loadStatus();
  };

  const sendAppreciation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thanksText.trim()) return;
    const res = await fetch(`/api/events/${id}/appreciation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: thanksText,
        visibility: "EVENT_CIRCLE",
      }),
    });
    if (res.ok) {
      setThanksSent(true);
      setThanksText("");
    }
  };

  if (loading) return <Skeleton className="h-96 w-full max-w-xl mx-auto" />;

  return (
    <div className="max-w-xl mx-auto space-y-6 text-center">
      <div className="flex items-center justify-between">
        <Badge tone="gold">
          <Sparkles className="h-3.5 w-3.5" /> Grand Reveal
        </Badge>
        <button
          onClick={() => setSoundEnabled((s) => !s)}
          className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink rounded-full surface-card px-3 py-1.5"
          aria-label="Toggle reveal sound effects"
        >
          {soundEnabled ? (
            <>
              <Volume2 className="h-3.5 w-3.5 text-forest-600" /> Sound On
            </>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5" /> Muted
            </>
          )}
        </button>
      </div>

      {!status?.authorised ? (
        <Card className="p-8 space-y-6 shadow-elevated">
          <div className="h-16 w-16 rounded-3xl bg-forest-700 text-festive-gold mx-auto flex items-center justify-center">
            <Lock className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
              The Secret Stays Sealed… For Now
            </h1>
            <p className="text-sm text-ink-muted">
              {status?.reason || "Waiting for the server-authoritative reveal moment."}
            </p>
          </div>
          {status && (
            <Countdown
              targetIso={status.reveal_at}
              serverNowIso={status.server_now}
              label="Server-Synced Reveal Countdown"
            />
          )}
          {status?.is_organiser && (
            <div className="pt-4 border-t border-forest-700/10 space-y-2">
              <p className="text-xs text-ink-muted">
                As organiser, you can open the Grand Reveal early for everyone when your group is ready:
              </p>
              <Button variant="gold" onClick={triggerOrganiserReveal}>
                <Sparkles className="h-4 w-4" /> Start Grand Reveal Now
              </Button>
            </div>
          )}
        </Card>
      ) : !revealed ? (
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-[2.25rem] bg-forest-700 text-cream p-10 shadow-elevated space-y-6 relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,168,93,0.25),transparent_60%)] pointer-events-none" />
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 2.2 }}
            className="h-24 w-24 rounded-3xl bg-festive-red text-white mx-auto flex items-center justify-center shadow-gold border-4 border-festive-gold relative"
          >
            <Gift className="h-12 w-12" />
          </motion.div>
          <div className="space-y-2 relative">
            <p className="text-xs uppercase tracking-widest text-festive-gold font-semibold">
              {status.event_name}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              Your Gift Box Is Unlocked!
            </h1>
            <p className="text-sm text-cream/85">
              Tap below to unwrap and discover who was secretly gifting to you.
            </p>
          </div>
          {error && (
            <p className="text-xs text-festive-gold bg-black/20 p-3 rounded-xl">{error}</p>
          )}
          <Button
            variant="gold"
            size="lg"
            loading={unwrapping}
            onClick={unwrapGiftBox}
            className="w-full relative"
          >
            <Sparkles className="h-5 w-5" /> Unwrap My Secret Santa
          </Button>
        </motion.div>
      ) : (
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-5"
        >
          <Card className="p-8 space-y-5 shadow-elevated border-festive-gold/60 relative overflow-hidden">
            {/* Subtle CSS confetti sparkles */}
            <div className="flex justify-center gap-2 text-2xl select-none" aria-hidden="true">
              ✨ 🎁 🎄 ✨
            </div>
            <p className="text-xs uppercase tracking-widest text-forest-500 font-semibold">
              Your Secret Santa Was…
            </p>
            <div className="flex flex-col items-center gap-3">
              <Avatar
                name={revealed.santa.display_name}
                src={revealed.santa.avatar_url}
                size="xl"
              />
              <h1 className="font-serif text-4xl font-bold text-forest-700 dark:text-cream">
                {revealed.santa.display_name}
              </h1>
              {revealed.santa.bio && (
                <p className="text-sm text-ink-muted max-w-sm">{revealed.santa.bio}</p>
              )}
            </div>

            {revealed.guess_result && (
              <div
                className={`rounded-2xl p-4 text-sm ${
                  revealed.guess_result.correct
                    ? "bg-forest-700 text-cream"
                    : "bg-cream-beige/70 text-ink"
                }`}
              >
                {revealed.guess_result.correct ? (
                  <p className="font-semibold">
                    🕵️ Spot on! You predicted {revealed.guess_result.guessed_name} and earned +
                    {revealed.guess_result.points_earned} detective points!
                  </p>
                ) : (
                  <p>
                    Plot twist! You guessed{" "}
                    <strong>{revealed.guess_result.guessed_name}</strong> — they kept their cover well!
                  </p>
                )}
              </div>
            )}

            {/* Send Thank-You Appreciation */}
            <div className="pt-4 border-t border-forest-700/10 text-left space-y-3">
              <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <Heart className="h-5 w-5 text-festive-red" /> Send a Thank-You Note
              </h2>
              {thanksSent ? (
                <div className="rounded-2xl bg-forest-50 p-3.5 text-sm text-forest-700 flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4" /> Appreciation delivered! (+20 pts)
                </div>
              ) : (
                <form onSubmit={sendAppreciation} className="space-y-3">
                  <Textarea
                    placeholder={`Write a warm thank-you note to ${revealed.santa.display_name.split(" ")[0]}...`}
                    value={thanksText}
                    onChange={(e) => setThanksText(e.target.value)}
                  />
                  <Button type="submit" className="w-full">
                    Send Appreciation (+20 pts)
                  </Button>
                </form>
              )}
            </div>

            <div className="pt-2">
              <Link href={`/events/${id}/memories`}>
                <Button variant="secondary" className="w-full">
                  <Camera className="h-4 w-4" /> Share Gift Photo & View Christmas Wrapped
                </Button>
              </Link>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}


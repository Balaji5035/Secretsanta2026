"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveRefresh } from "@/lib/hooks/useLiveRefresh";
import {
  ArrowRight,
  Camera,
  Compass,
  Flame,
  Gift,
  MessageCircle,
  Search,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  Skeleton,
} from "@/components/ui/primitives";
import { Countdown } from "@/components/features/Countdown";
import { SantaEmblem } from "@/components/features/ChristmasEffects";
import { EVENT_STATUS_LABELS, hasActiveAssignments } from "@/lib/domain/event-lifecycle";
import { formatBudgetRange } from "@/lib/utils/format";
import type { EventRecord, Profile } from "@/types/domain";

interface EventWithMeta extends EventRecord {
  my_role: "ORGANISER" | "PARTICIPANT";
  participant_count: number;
  unread_messages: number;
}

/**
 * Participant Home Dashboard — Admin is automatically routed to their dedicated Admin Control Center.
 */
export default function HomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [eventsList, setEventsList] = useState<EventWithMeta[]>([]);
  const [christmasEvent, setChristmasEvent] = useState<EventWithMeta | null>(null);
  const [serverNow, setServerNow] = useState<string | undefined>();
  const [discoveryStats, setDiscoveryStats] = useState({
    rated: 0,
    total: 18,
    personality: "",
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [pRes, eRes, dRes] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/events", { cache: "no-store" }),
        fetch("/api/discovery/cards", { cache: "no-store" }),
      ]);

      let mainEventId = "evt-christmas-2026";
      if (eRes.ok) {
        const ed = await eRes.json();
        const list: EventWithMeta[] = ed.events || [];
        setEventsList(list);
        setChristmasEvent((prev) => {
          const kept = prev ? list.find((e) => e.id === prev.id) : undefined;
          const main =
            kept || list.find((e) => e.id === "evt-christmas-2026") || list[0] || null;
          if (main) mainEventId = main.id;
          return main;
        });
        setServerNow(ed.server_now);
      }

      if (pRes.ok) {
        const pd = await pRes.json();
        if (pd.is_admin) {
          router.replace(`/events/${mainEventId}/organiser`);
          return;
        }
        setProfile(pd.profile);
      }

      if (dRes.ok) {
        const dd = await dRes.json();
        setDiscoveryStats({
          rated: dd.rated_count || 0,
          total: dd.total_count || 18,
          personality: dd.personality?.personalityType || "",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveRefresh(load, 10_000);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const eventId = christmasEvent?.id || "evt-christmas-2026";
  const drawn = christmasEvent ? hasActiveAssignments(christmasEvent.status) : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SantaEmblem size="md" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-600">
              ❄️ Tolaram Secret Santa 2026
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-700 dark:text-cream">
              Ho Ho Ho, {profile?.display_name?.split(" ")[0] || "Friend"}!
            </h1>
          </div>
        </div>
        <Badge tone="forest">Secret Santa Participant 🎄</Badge>
      </div>

      {/* Multi-Circle Switcher for Participants in >1 Circle */}
      {eventsList.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-festive-gold/30 bg-cream-surface px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-forest-700">Your Circles:</span>
            {eventsList.map((ev) => {
              const active = christmasEvent?.id === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setChristmasEvent(ev)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-all border ${
                    active
                      ? "bg-festive-red text-white border-festive-red shadow-sm"
                      : "bg-cream text-ink border-forest-700/15 hover:border-festive-red/40"
                  }`}
                >
                  {ev.name}
                </button>
              );
            })}
          </div>
          <Link href="/circles" className="text-xs font-semibold text-festive-red hover:underline">
            View all ({eventsList.length})
          </Link>
        </div>
      )}

      {/* Friendly State for Unassigned Late Joinees */}
      {!christmasEvent && (
        <Card className="p-6 border-festive-gold/40 bg-cream-surface space-y-2">
          <h2 className="font-serif text-xl font-bold text-forest-700">
            Waiting for a Secret Santa Circle 🎄
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            The current circle has already completed its draw or hasn&apos;t opened for late
            joinees yet. Complete your <strong>Discover My Vibe</strong> &amp;{" "}
            <strong>Wishlist</strong> now so you&apos;re ready as soon as your Admin opens the
            Late Joinees Circle or sends an invite link!
          </p>
        </Card>
      )}

      {/* Main Christmas Hero Banner */}
      {christmasEvent && (
        <div className="rounded-3xl bg-gradient-to-br from-forest-700 via-forest-800 to-forest-900 text-white p-6 shadow-elevated grid md:grid-cols-12 gap-6 items-center border-2 border-festive-gold/40">
          <div className="md:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-festive-gold/25 text-festive-gold">
                {EVENT_STATUS_LABELS[christmasEvent.status]?.label}
              </Badge>
              <Badge className="bg-white/15 text-white">
                Budget:{" "}
                {formatBudgetRange(
                  christmasEvent.minimum_budget,
                  christmasEvent.maximum_budget,
                  christmasEvent.currency_code
                )}
              </Badge>
            </div>

            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
              {christmasEvent.status === "REVEALED"
                ? "Grand Reveal is LIVE! Unwrap your Santa 🎁"
                : drawn
                  ? "Your Tolaram Secret Mission is waiting! 🎅"
                  : "Registration is open — swipe your gift vibe!"}
            </h2>
            <p className="text-sm text-white/85">{christmasEvent.description}</p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {christmasEvent.status === "REVEALED" ? (
                <Link href={`/events/${eventId}/reveal`}>
                  <Button variant="gold" size="lg">
                    Unwrap My Secret Santa <Sparkles className="h-4 w-4" />
                  </Button>
                </Link>
              ) : drawn ? (
                <>
                  <Link href={`/events/${eventId}/mission`}>
                    <Button variant="gold">
                      Open Secret Mission <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/events/${eventId}/chat`}>
                    <Button
                      variant="outline"
                      className="border-white/30 text-white hover:bg-white/10"
                    >
                      <MessageCircle className="h-4 w-4" /> Anonymous Chat
                      {christmasEvent.unread_messages > 0 && (
                        <span className="ml-1 rounded-full bg-festive-gold text-forest-900 px-2 py-0.5 text-[11px] font-bold">
                          {christmasEvent.unread_messages}
                        </span>
                      )}
                    </Button>
                  </Link>
                </>
              ) : (
                <Link href="/discover">
                  <Button variant="gold">
                    Swipe My Gift Vibe First <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="md:col-span-5">
            <Countdown
              targetIso={drawn ? christmasEvent.reveal_at : christmasEvent.draw_at}
              serverNowIso={serverNow}
              label={drawn ? "Countdown to Grand Reveal" : "Countdown to Secret Draw"}
            />
          </div>
        </div>
      )}

      {/* Participant 6-Card Journey */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link href="/discover" className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all">
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
                <Compass className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-ink-muted">
                {discoveryStats.rated}/{discoveryStats.total} cards
              </span>
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">1. Discover My Vibe</h3>
              <p className="text-xs text-ink-muted mt-1">
                {discoveryStats.personality
                  ? `Your vibe: ${discoveryStats.personality}`
                  : "Swipe gift cards so your Santa picks something you love."}
              </p>
            </div>
            <ProgressBar value={discoveryStats.rated} max={discoveryStats.total} />
          </Card>
        </Link>

        <Link href="/wishlist" className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all">
            <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">2. My Wishlist</h3>
              <p className="text-xs text-ink-muted mt-1">
                Add gift ideas, links, favourite colours, and things to avoid.
              </p>
            </div>
          </Card>
        </Link>

        <Link href={`/events/${eventId}/mission`} className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all border-festive-gold/50">
            <div className="h-10 w-10 rounded-2xl bg-festive-gold/25 text-forest-800 flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">3. My Secret Mission</h3>
              <p className="text-xs text-ink-muted mt-1">
                See who you’re gifting, tailored ideas, and update your gift delivery status!
              </p>
            </div>
          </Card>
        </Link>

        <Link href={`/events/${eventId}/chat`} className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all">
            <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">4. Anonymous Chat</h3>
              <p className="text-xs text-ink-muted mt-1">
                Message your Recipient or reply to your Secret Santa privately.
              </p>
            </div>
          </Card>
        </Link>

        <Link href={`/events/${eventId}/mystery`} className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all">
            <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">5. Guess Your Santa</h3>
              <p className="text-xs text-ink-muted mt-1">
                Inspect mystery clues and lock in your Santa prediction (+50 pts!).
              </p>
            </div>
          </Card>
        </Link>

        <Link href={`/events/${eventId}/challenges`} className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all">
            <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">
                6. Challenges & Leaderboard
              </h3>
              <p className="text-xs text-ink-muted mt-1">
                Play daily Christmas prompts and climb the festive leaderboard.
              </p>
            </div>
          </Card>
        </Link>
      </div>

      {/* Reveal & Memories Strip */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Link href={`/events/${eventId}/reveal`} className="block">
          <Card warm className="flex items-center justify-between gap-4 hover:shadow-elevated transition-all">
            <div>
              <p className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                Christmas Finale
              </p>
              <h3 className="font-serif text-xl font-bold text-ink">Grand Reveal 🎁</h3>
              <p className="text-xs text-ink-muted">
                Unwrap your digital gift box when reveal opens.
              </p>
            </div>
            <Sparkles className="h-6 w-6 text-festive-gold shrink-0" />
          </Card>
        </Link>

        <Link href={`/events/${eventId}/memories`} className="block">
          <Card warm className="flex items-center justify-between gap-4 hover:shadow-elevated transition-all">
            <div>
              <p className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                Keepsakes
              </p>
              <h3 className="font-serif text-xl font-bold text-ink">
                Gift Photos & Wrapped
              </h3>
              <p className="text-xs text-ink-muted">
                Share gift photos and view your Christmas Wrapped card.
              </p>
            </div>
            <Camera className="h-6 w-6 text-forest-700 shrink-0" />
          </Card>
        </Link>
      </div>
    </div>
  );
}

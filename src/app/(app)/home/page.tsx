"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Compass,
  Flame,
  Gift,
  MessageCircle,
  Search,
  Settings,
  Shield,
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
import { EVENT_STATUS_LABELS, hasActiveAssignments } from "@/lib/domain/event-lifecycle";
import { formatBudgetRange } from "@/lib/utils/format";
import type { EventRecord, Profile } from "@/types/domain";

interface EventWithMeta extends EventRecord {
  my_role: "ORGANISER" | "PARTICIPANT";
  participant_count: number;
  unread_messages: number;
}

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [christmasEvent, setChristmasEvent] = useState<EventWithMeta | null>(null);
  const [serverNow, setServerNow] = useState<string | undefined>();
  const [discoveryStats, setDiscoveryStats] = useState({
    rated: 0,
    total: 18,
    personality: "",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [pRes, eRes, dRes] = await Promise.all([
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/events", { cache: "no-store" }),
          fetch("/api/discovery/cards", { cache: "no-store" }),
        ]);
        if (pRes.ok) {
          const pd = await pRes.json();
          setProfile(pd.profile);
          setIsAdmin(Boolean(pd.is_admin));
        }
        if (eRes.ok) {
          const ed = await eRes.json();
          const list: EventWithMeta[] = ed.events || [];
          // Always focus on the primary Christmas Secret Santa event
          const main =
            list.find((e) => e.id === "evt-christmas-2026") ||
            list.find((e) => e.status === "REVEALED") ||
            list[0] ||
            null;
          setChristmasEvent(main);
          setServerNow(ed.server_now);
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
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-48 w-full" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const eventId = christmasEvent?.id || "evt-christmas-2026";
  const drawn = christmasEvent ? hasActiveAssignments(christmasEvent.status) : false;

  return (
    <div className="space-y-6">
      {/* Warm Festive Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-festive-red">
            🎄 Christmas Secret Santa 2026
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-700 dark:text-cream mt-1">
            Merry Christmas, {profile?.display_name?.split(" ")[0] || "Friend"}!
          </h1>
        </div>
        <Badge tone={isAdmin ? "gold" : "forest"}>
          {isAdmin ? "Admin / Organiser" : "Secret Santa Joinee"}
        </Badge>
      </div>

      {/* Admin Quick Bar (Visible ONLY to Admin) */}
      {isAdmin && christmasEvent && (
        <Card warm className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-festive-gold/50">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
              Admin Controls
            </p>
            <p className="text-sm text-ink">
              Manage participants, exclusions, run/reset the draw, or trigger the Christmas Grand Reveal.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href={`/events/${eventId}/organiser`}>
              <Button size="sm" variant="gold">
                <Settings className="h-4 w-4" /> Manage Draw & Reveal
              </Button>
            </Link>
            <Link href="/admin">
              <Button size="sm" variant="secondary">
                <Shield className="h-4 w-4" /> Admin Portal
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Main Christmas Secret Santa Hero Card */}
      {christmasEvent && (
        <div className="rounded-3xl bg-forest-700 text-cream p-6 shadow-elevated grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-festive-gold/25 text-festive-gold">
                {EVENT_STATUS_LABELS[christmasEvent.status]?.label}
              </Badge>
              <Badge className="bg-white/15 text-cream">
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
                  ? "Your Secret Santa mission is waiting."
                  : "Get ready for the Christmas Secret Draw!"}
            </h2>
            <p className="text-sm text-cream/85">
              {christmasEvent.participant_count} participants in the exchange ·{" "}
              {christmasEvent.description}
            </p>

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
                      View My Secret Mission <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/events/${eventId}/chat`}>
                    <Button
                      variant="outline"
                      className="border-white/30 text-white hover:bg-white/10"
                    >
                      <MessageCircle className="h-4 w-4" /> Anonymous Chat
                      {christmasEvent.unread_messages > 0 && (
                        <span className="ml-1 rounded-full bg-festive-red px-2 py-0.5 text-[11px]">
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
              label={drawn ? "Countdown to Christmas Reveal" : "Countdown to Secret Draw"}
            />
          </div>
        </div>
      )}

      {/* Simple 6-Tile Christmas Secret Santa Menu */}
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
                Add gift ideas, links, favourite colours, and things you don’t want.
              </p>
            </div>
          </Card>
        </Link>

        <Link href={`/events/${eventId}/mission`} className="group block">
          <Card className="h-full space-y-3 group-hover:shadow-elevated transition-all border-festive-gold/40">
            <div className="h-10 w-10 rounded-2xl bg-festive-gold/20 text-forest-800 flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">3. My Secret Mission</h3>
              <p className="text-xs text-ink-muted mt-1">
                See who you’re gifting, tailored gift ideas, and track your gift prep.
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
            <div className="h-10 w-10 rounded-2xl bg-festive-red/15 text-festive-red flex items-center justify-center">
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
            <div className="h-10 w-10 rounded-2xl bg-festive-red/15 text-festive-red flex items-center justify-center">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">
                6. Challenges & Leaderboard
              </h3>
              <p className="text-xs text-ink-muted mt-1">
                Play daily Christmas prompts and see who leads the festive board.
              </p>
            </div>
          </Card>
        </Link>
      </div>

      {/* Grand Reveal & Memories Strip */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Link href={`/events/${eventId}/reveal`} className="block">
          <Card warm className="flex items-center justify-between gap-4 hover:shadow-elevated transition-all">
            <div>
              <p className="text-xs font-semibold text-festive-red uppercase tracking-wider">
                Christmas Finale
              </p>
              <h3 className="font-serif text-xl font-bold text-ink">Grand Reveal</h3>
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

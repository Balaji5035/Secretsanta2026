"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Heart,
  RotateCcw,
  SkipForward,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  Skeleton,
} from "@/components/ui/primitives";
import type { PreferenceStrength } from "@/types/domain";

interface DiscoveryCardItem {
  id: string;
  category_id: string;
  category_name: string;
  category_icon: string;
  title: string;
  description: string;
  current_preference: PreferenceStrength | null;
}

interface PersonalityResult {
  personalityType: string;
  tagline: string;
  preferenceSummary: string;
  topCategories: string[];
  likedCount: number;
}

export default function DiscoverPage() {
  const [cards, setCards] = useState<DiscoveryCardItem[]>([]);
  const [personality, setPersonality] = useState<PersonalityResult | null>(null);
  const [ratedCount, setRatedCount] = useState(0);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewAll, setReviewAll] = useState(false);

  const load = async () => {
    try {
      const res = await fetch("/api/discovery/cards", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCards(data.cards || []);
      setRatedCount(data.rated_count || 0);
      setPersonality(data.personality || null);
      // Start on first unrated card
      const firstUnrated = (data.cards || []).findIndex(
        (c: DiscoveryCardItem) => !c.current_preference
      );
      setIndex(firstUnrated >= 0 ? firstUnrated : 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remainingCards = reviewAll
    ? cards
    : cards.filter((c) => !c.current_preference);
  const currentCard = remainingCards[index] ?? remainingCards[0] ?? null;
  const allDone = !reviewAll && remainingCards.length === 0 && cards.length > 0;

  const rateCard = async (strength: PreferenceStrength) => {
    if (!currentCard || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discovery_card_id: currentCard.id,
          preference_strength: strength,
          visibility: "ASSIGNED_SANTA",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPersonality(data.personality);
        setRatedCount(data.total_rated);
        setCards((prev) =>
          prev.map((c) =>
            c.id === currentCard.id ? { ...c, current_preference: strength } : c
          )
        );
        if (reviewAll) {
          if (index + 1 < cards.length) {
            setIndex((i) => i + 1);
          } else {
            setReviewAll(false);
            setIndex(0);
          }
        } else {
          setIndex(0);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full max-w-md mx-auto" />;

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="space-y-2 text-center">
        <Badge tone="gold">
          <Sparkles className="h-3.5 w-3.5" /> Discover Your Vibe
        </Badge>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          What makes you smile?
        </h1>
        <p className="text-sm text-ink-muted">
          Swipe cards or tap below—no awkward wishlists required. “Not for me” stays private.
        </p>
      </div>

      {/* Progress */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-ink-muted">
          <span>Discovery progress</span>
          <span className="font-semibold text-forest-700 dark:text-festive-gold">
            {ratedCount} / {cards.length} rated
          </span>
        </div>
        <ProgressBar value={ratedCount} max={cards.length || 1} />
      </div>

      {/* Swipe Card Deck or Completion Personality Summary */}
      {allDone ? (
        <Card className="p-7 text-center space-y-5 shadow-elevated border-festive-gold/40">
          <div className="h-14 w-14 rounded-2xl bg-forest-700 text-festive-gold mx-auto flex items-center justify-center">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-forest-500 font-semibold">
              Your Gift Personality
            </p>
            <h2 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
              {personality?.personalityType || "The Cozy Collector"}
            </h2>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            {personality?.preferenceSummary}
          </p>
          {personality?.topCategories && personality.topCategories.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {personality.topCategories.map((cat) => (
                <Badge key={cat} tone="forest">
                  {cat}
                </Badge>
              ))}
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Link href="/wishlist" className="flex-1">
              <Button className="w-full" variant="gold">
                Add Wishlist Items →
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => {
                setReviewAll(true);
                setIndex(0);
              }}
            >
              <RotateCcw className="h-4 w-4" /> Update Swipes
            </Button>
          </div>
        </Card>
      ) : currentCard ? (
        <div className="space-y-5">
          <div className="relative min-h-[330px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentCard.id}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.7}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 100) rateCard("LOVE");
                  else if (info.offset.x < -100) rateCard("NOT_FOR_ME");
                }}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -12 }}
                transition={{ duration: 0.2 }}
                className="cursor-grab active:cursor-grabbing rounded-[2rem] bg-forest-700 text-cream p-7 shadow-elevated min-h-[320px] flex flex-col justify-between relative overflow-hidden select-none"
              >
                <div className="absolute -bottom-20 -right-20 h-56 w-56 rounded-full bg-festive-gold/15 blur-2xl pointer-events-none" />
                <div className="flex items-center justify-between gap-2 relative">
                  <Badge className="bg-white/15 text-festive-gold">
                    {currentCard.category_name}
                  </Badge>
                  <span className="text-xs text-cream/70">
                    Swipe right to love · left to pass
                  </span>
                </div>

                <div className="space-y-3 relative my-6">
                  <h2 className="font-serif text-3xl font-bold text-white leading-tight">
                    {currentCard.title}
                  </h2>
                  <p className="text-sm sm:text-base text-cream/85 leading-relaxed">
                    {currentCard.description}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-cream/70 relative">
                  <span>Visible to your assigned Santa only</span>
                  {currentCard.current_preference && (
                    <Badge className="bg-festive-gold text-forest-900">
                      Current: {currentCard.current_preference}
                    </Badge>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Accessible Action Buttons (WCAG alternative to swipe) */}
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate gift preference">
            <Button
              variant="outline"
              size="md"
              disabled={saving}
              onClick={() => rateCard("NOT_FOR_ME")}
              className="flex-col h-16 gap-1 border-festive-red/30 text-festive-red hover:bg-festive-red/10"
            >
              <X className="h-5 w-5" />
              <span className="text-[11px]">Not for me</span>
            </Button>
            <Button
              variant="ghost"
              size="md"
              disabled={saving}
              onClick={() => rateCard("SKIP")}
              className="flex-col h-16 gap-1"
            >
              <SkipForward className="h-5 w-5" />
              <span className="text-[11px]">Skip</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              disabled={saving}
              onClick={() => rateCard("LIKE")}
              className="flex-col h-16 gap-1"
            >
              <ThumbsUp className="h-5 w-5" />
              <span className="text-[11px]">Like it</span>
            </Button>
            <Button
              variant="gold"
              size="md"
              disabled={saving}
              onClick={() => rateCard("LOVE")}
              className="flex-col h-16 gap-1"
            >
              <Heart className="h-5 w-5 fill-current" />
              <span className="text-[11px]">Love it</span>
            </Button>
          </div>
        </div>
      ) : null}

      {/* Live Gift Personality Preview */}
      {personality && ratedCount >= 3 && !allDone && (
        <Card warm className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-[11px] uppercase tracking-wider text-forest-600 font-semibold">
              Emerging Gift Personality
            </p>
            <p className="font-serif text-lg font-bold text-ink">
              {personality.personalityType}
            </p>
            <p className="text-xs text-ink-muted">{personality.tagline}</p>
          </div>
          <Link href="/wishlist">
            <Button size="sm" variant="secondary">
              Wishlist →
            </Button>
          </Link>
        </Card>
      )}
    </div>
  );
}


"use client";

import React, { use, useEffect, useState } from "react";
import { Check, Lock, Search, Sparkles } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateTimeInTimezone } from "@/lib/utils/format";

interface ClueItem {
  id: string;
  clue_number: number;
  clue_text: string;
  released_at: string;
}

interface Candidate {
  member_id: string;
  display_name: string;
  nickname: string | null;
  avatar_url: string | null;
}

export default function MysteryInvestigationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [clues, setClues] = useState<ClueItem[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [confidence, setConfidence] = useState(75);
  const [lockedAt, setLockedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`/api/events/${id}/my-clues`, { cache: "no-store" }),
      fetch(`/api/events/${id}/my-guess`, { cache: "no-store" }),
    ])
      .then(async ([cRes, gRes]) => {
        if (cRes.ok) {
          const cd = await cRes.json();
          setClues(cd.clues || []);
        }
        if (gRes.ok) {
          const gd = await gRes.json();
          setCandidates(gd.candidates || []);
          if (gd.guess) {
            setSelectedId(gd.guess.guessed_member_id);
            setConfidence(gd.guess.confidence_score ?? 75);
            setLockedAt(gd.guess.locked_at);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  const submitGuess = async (lock: boolean) => {
    if (!selectedId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/events/${id}/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guessed_member_id: selectedId,
          confidence_score: confidence,
          lock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Could not save prediction.");
        return;
      }
      if (data.guess?.locked_at) setLockedAt(data.guess.locked_at);
      setFeedback(
        lock
          ? "Final prediction locked! You’ll find out if you were right at Grand Reveal."
          : "Prediction saved! (+10 pts) You can revise it until Grand Reveal."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <Badge tone="gold">
          <Search className="h-3.5 w-3.5" /> Detective Mode
        </Badge>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          Guess Your Secret Santa
        </h1>
        <p className="text-sm text-ink-muted">
          Inspect clues from your Santa and predict who’s gifting to you. Correct guesses earn +50 pts at Grand Reveal!
        </p>
      </div>

      {/* Received Clues */}
      <Card warm className="space-y-3">
        <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-festive-gold" /> Clues From Your Santa ({clues.length})
        </h2>
        {clues.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No clues released yet"
            description="Your Secret Santa hasn’t dropped a clue yet. Check back soon or nudge them in Anonymous Chat!"
          />
        ) : (
          <div className="space-y-2.5">
            {clues.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-cream-surface p-4 border border-forest-700/10 space-y-1"
              >
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <Badge tone="forest">Clue #{c.clue_number}</Badge>
                  <span>{formatDateTimeInTimezone(c.released_at)}</span>
                </div>
                <p className="text-sm font-medium text-ink pt-1">“{c.clue_text}”</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Suspects / Candidates */}
      <Card className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink">
            Who do you suspect?
          </h2>
          {lockedAt && (
            <Badge tone="gold">
              <Lock className="h-3 w-3" /> Prediction Locked
            </Badge>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {candidates.map((c) => {
            const selected = selectedId === c.member_id;
            return (
              <button
                key={c.member_id}
                type="button"
                disabled={Boolean(lockedAt)}
                onClick={() => setSelectedId(c.member_id)}
                className={`flex items-center justify-between rounded-2xl p-3.5 border text-left transition-all ${
                  selected
                    ? "bg-forest-700 text-white border-forest-700 shadow-soft"
                    : "bg-cream border-forest-700/15 text-ink hover:border-forest-500"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={c.display_name} src={c.avatar_url} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{c.display_name}</p>
                    {c.nickname && (
                      <p className={`text-xs ${selected ? "text-cream/75" : "text-ink-muted"}`}>
                        “{c.nickname}”
                      </p>
                    )}
                  </div>
                </div>
                {selected && <Check className="h-5 w-5 text-festive-gold" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex justify-between text-xs font-medium text-ink">
            <span>Confidence meter</span>
            <span className="text-forest-700 dark:text-festive-gold font-bold">
              {confidence}% sure
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            disabled={Boolean(lockedAt)}
            value={confidence}
            onChange={(e) => setConfidence(Number(e.target.value))}
            className="w-full accent-forest-700"
          />
        </div>

        {feedback && (
          <p role="status" className="text-xs text-forest-700 bg-forest-50 rounded-xl p-3 font-medium">
            {feedback}
          </p>
        )}

        {!lockedAt && (
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={!selectedId}
              loading={saving}
              onClick={() => submitGuess(false)}
            >
              Save Prediction
            </Button>
            <Button
              variant="gold"
              disabled={!selectedId}
              loading={saving}
              onClick={() => submitGuess(true)}
            >
              <Lock className="h-4 w-4" /> Lock Final Prediction
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}


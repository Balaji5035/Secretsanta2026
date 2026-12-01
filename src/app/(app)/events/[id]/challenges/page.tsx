"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { CheckCircle2, Flame, Lock, Trophy } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Skeleton,
} from "@/components/ui/primitives";

interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  points: number;
  unlocked: boolean;
  completed: boolean;
  my_response: string | null;
  completions_count: number;
}

interface LeaderboardEntry {
  member_id: string;
  display_name: string;
  avatar_url: string | null;
  points: number;
  is_me: boolean;
}

export default function ChallengesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, lRes] = await Promise.all([
      fetch(`/api/events/${id}/challenges`, { cache: "no-store" }),
      fetch(`/api/events/${id}/leaderboard`, { cache: "no-store" }),
    ]);
    if (cRes.ok) {
      const cd = await cRes.json();
      setChallenges(cd.challenges || []);
    }
    if (lRes.ok) {
      const ld = await lRes.json();
      setLeaderboard(ld.entries || []);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const completeChallenge = async (challengeId: string) => {
    setSubmittingId(challengeId);
    try {
      const res = await fetch(`/api/events/${id}/challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge_id: challengeId,
          response: responses[challengeId] || "Completed!",
        }),
      });
      if (res.ok) await load();
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Badge tone="red">
          <Flame className="h-3.5 w-3.5" /> Advent Mystery Countdown
        </Badge>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          Daily Challenges & Leaderboard
        </h1>
        <p className="text-sm text-ink-muted">
          Points celebrate participation and thoughtfulness—never how much you spend.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          {challenges.map((c, idx) => (
            <Card key={c.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={c.completed ? "forest" : c.unlocked ? "gold" : "neutral"}>
                      Day {idx + 1} · +{c.points} pts
                    </Badge>
                    {c.completed && (
                      <span className="inline-flex items-center gap-1 text-xs text-forest-600 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-bold text-ink">{c.title}</h2>
                </div>
                {!c.unlocked && <Lock className="h-4 w-4 text-ink-muted shrink-0" />}
              </div>

              <p className="text-sm text-ink-muted">{c.description}</p>

              {c.completed ? (
                <div className="rounded-2xl bg-cream-beige/70 px-3.5 py-2.5 text-xs text-ink">
                  Your entry: <strong>{c.my_response}</strong>
                </div>
              ) : c.unlocked ? (
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <Input
                      placeholder="Write your playful response..."
                      value={responses[c.id] || ""}
                      onChange={(e) =>
                        setResponses((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                    />
                  </div>
                  <Button
                    size="sm"
                    loading={submittingId === c.id}
                    onClick={() => completeChallenge(c.id)}
                  >
                    Complete (+{c.points})
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-ink-muted italic">
                  Unlocks soon as the mystery period progresses.
                </p>
              )}
            </Card>
          ))}
        </div>

        {/* Playful Leaderboard */}
        <div className="lg:col-span-5">
          <Card warm className="space-y-4 sticky top-20">
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Trophy className="h-5 w-5 text-festive-gold" /> Circle Leaderboard
            </h2>
            <div className="space-y-2.5">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.member_id}
                  className={`flex items-center justify-between rounded-2xl p-3 border ${
                    entry.is_me
                      ? "bg-forest-700 text-white border-forest-700"
                      : "bg-cream-surface text-ink border-forest-700/10"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-serif text-lg font-bold w-6 text-center text-festive-gold">
                      {idx + 1}
                    </span>
                    <Avatar
                      name={entry.display_name}
                      src={entry.avatar_url}
                      size="sm"
                    />
                    <span className="text-sm font-semibold">
                      {entry.display_name} {entry.is_me && "(You)"}
                    </span>
                  </div>
                  <span className="text-sm font-bold">{entry.points} pts</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}


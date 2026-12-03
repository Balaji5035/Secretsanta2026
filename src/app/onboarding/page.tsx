"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Lock, Sparkles } from "lucide-react";
import { Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/format";

function OnboardingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/discover";

  const [displayName, setDisplayName] = useState("");
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [timezone, setTimezone] = useState("UTC");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    } catch {
      setTimezone("UTC");
    }
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          setDisplayName(data.profile.display_name || "");
          setNickname(data.profile.nickname || "");
          setBio(data.profile.bio || "");
          if (data.profile.currency_code) setCurrency(data.profile.currency_code);
        }
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          nickname: nickname || null,
          bio: bio || null,
          currency_code: currency,
          timezone,
          onboarding_completed: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Could not save profile.");
        return;
      }
      router.push(nextPath);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-cream py-10 px-4 flex items-center justify-center">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-festive-gold/20 text-forest-800 px-3.5 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" /> Takes under 2 minutes
          </div>
          <h1 className="font-serif text-3xl font-bold text-forest-700">
            Welcome to Tolaram Secret Santa 🎅
          </h1>
          <p className="text-sm text-ink-muted">
            Set up your reusable gifting profile once—use it across Secret Santa,
            birthdays, and every circle you join.
          </p>
        </div>

        <Card className="p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Display name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How your circle knows you"
            />
            <Input
              label="Optional nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Ami, Ro, TJ"
            />
            <Textarea
              label="Short gifting bio (optional)"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Coffee nerd, loves cosy reads, weekend hikes..."
            />

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  Preferred Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm text-ink"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>

            <div className="rounded-2xl bg-cream-beige/70 p-3.5 flex items-start gap-2.5 text-xs text-ink-muted">
              <Lock className="h-4 w-4 text-forest-700 shrink-0 mt-0.5" />
              <p>
                <strong>Privacy promise:</strong> Your gift preferences and wishlist are
                never made public automatically. You control who sees every item.
              </p>
            </div>

            {error && (
              <p className="text-xs text-festive-red bg-festive-red/10 p-3 rounded-xl">
                {error}
              </p>
            )}

            <Button type="submit" loading={saving} className="w-full" size="lg">
              <Check className="h-4 w-4" /> Save & Discover My Gift Vibe{" "}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-cream" />}>
      <OnboardingInner />
    </Suspense>
  );
}


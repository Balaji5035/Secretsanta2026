"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Gift, Lock, Sparkles, Wallet } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import { formatBudgetRange, formatDateShort } from "@/lib/utils/format";

interface InvitePreview {
  event_id: string;
  name: string;
  description: string | null;
  currency_code: string;
  minimum_budget: number;
  maximum_budget: number;
  gift_exchange_at: string;
  registration_deadline: string;
  delivery_method: string;
  status: string;
  joinable: boolean;
  organiser_name: string;
  additional_instructions: string;
}

export default function JoinEventPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [invRes, sesRes] = await Promise.all([
          fetch(`/api/invitations/${encodeURIComponent(token)}`, { cache: "no-store" }),
          fetch("/api/auth/session", { cache: "no-store" }),
        ]);
        const sesData = await sesRes.json();
        setAuthenticated(Boolean(sesData.authenticated));

        const invData = await invRes.json();
        if (!invRes.ok) {
          setError(invData.error || "Invalid or expired invitation.");
        } else {
          setPreview(invData.invitation);
        }
      } catch {
        setError("Could not reach the server. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [token]);

  const handleJoin = async () => {
    if (!authenticated) {
      router.push(`/auth?next=${encodeURIComponent(`/join/${token}`)}`);
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}/accept`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not join circle.");
        return;
      }
      router.push(`/events/${data.event_id}`);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-dvh bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-forest-700 text-festive-gold flex items-center justify-center">
              <Gift className="h-5 w-5" />
            </div>
            <span className="font-serif text-2xl font-bold text-forest-700">
              🎅 Tolaram Secret Santa
            </span>
          </Link>
        </div>

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : error && !preview ? (
          <Card className="p-6 text-center space-y-4">
            <h1 className="font-serif text-2xl font-bold text-festive-red">
              Invitation Unavailable
            </h1>
            <p className="text-sm text-ink-muted">{error}</p>
            <Link href="/" className="block">
              <Button variant="secondary" className="w-full">
                Return to Home
              </Button>
            </Link>
          </Card>
        ) : preview ? (
          <Card className="p-6 space-y-5 shadow-elevated">
            <div className="space-y-2 text-center">
              <Badge tone="gold">
                <Sparkles className="h-3.5 w-3.5" /> You’ve been invited
              </Badge>
              <h1 className="font-serif text-3xl font-bold text-forest-700">
                {preview.name}
              </h1>
              <p className="text-xs text-ink-muted">
                Hosted by <strong className="text-ink">{preview.organiser_name}</strong>
              </p>
            </div>

            {preview.description && (
              <p className="text-sm text-ink-muted text-center leading-relaxed">
                {preview.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-cream-beige/70 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <Wallet className="h-3.5 w-3.5 text-forest-600" /> Gift Budget
                </div>
                <p className="text-sm font-semibold text-ink">
                  {formatBudgetRange(
                    preview.minimum_budget,
                    preview.maximum_budget,
                    preview.currency_code
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-cream-beige/70 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <Calendar className="h-3.5 w-3.5 text-forest-600" /> Gift Exchange
                </div>
                <p className="text-sm font-semibold text-ink">
                  {formatDateShort(preview.gift_exchange_at)}
                </p>
              </div>
            </div>

            {preview.additional_instructions && (
              <div className="rounded-2xl border border-forest-700/10 p-3 text-xs text-ink-muted">
                <strong className="text-ink">Circle Rules:</strong>{" "}
                {preview.additional_instructions}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Lock className="h-4 w-4 text-forest-500 shrink-0" />
              <span>
                Participant lists and assignments remain private until you join.
              </span>
            </div>

            {error && (
              <p role="alert" className="text-xs text-festive-red bg-festive-red/10 p-3 rounded-xl">
                {error}
              </p>
            )}

            {preview.joinable ? (
              <Button
                size="lg"
                variant="gold"
                loading={joining}
                onClick={handleJoin}
                className="w-full"
              >
                {authenticated ? "Confirm & Join Circle" : "Sign In to Join Circle"}
              </Button>
            ) : (
              <div className="text-center space-y-2">
                <Badge tone="red">Registration Closed</Badge>
                <p className="text-xs text-ink-muted">
                  This circle is no longer accepting new participants. If you are already a member, sign in to open it.
                </p>
                <Button variant="secondary" onClick={handleJoin} className="w-full">
                  Open My Existing Membership
                </Button>
              </div>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}


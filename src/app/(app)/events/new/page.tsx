"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  QrCode,
  Share2,
  Sparkles,
} from "lucide-react";
import QRCode from "qrcode";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/format";

function defaultDateOffset(days: number): string {
  const d = new Date(Date.now() + days * 86400 * 1000);
  d.setMinutes(0, 0, 0);
  return d.toISOString().slice(0, 16);
}

export default function CreateEventWizardPage() {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Basic Information
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [organisationName, setOrganisationName] = useState("");
  const [theme, setTheme] = useState("secretly-yours");

  // Step 2: Gifting Rules
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [minBudget, setMinBudget] = useState("15000");
  const [maxBudget, setMaxBudget] = useState("30000");
  const [deliveryMethod, setDeliveryMethod] = useState<"PHYSICAL" | "REMOTE" | "HYBRID">("HYBRID");
  const [additionalInstructions, setAdditionalInstructions] = useState("");

  // Step 3: Timeline
  const [registrationDeadline, setRegistrationDeadline] = useState(() => defaultDateOffset(7));
  const [drawAt, setDrawAt] = useState(() => defaultDateOffset(8));
  const [giftExchangeAt, setGiftExchangeAt] = useState(() => defaultDateOffset(20));
  const [revealAt, setRevealAt] = useState(() => defaultDateOffset(21));

  // Step 4: Experience Configuration
  const [config, setConfig] = useState({
    anonymous_messaging: true,
    gift_discovery: true,
    wishlist: true,
    clues: true,
    guess_your_santa: true,
    daily_challenges: true,
    leaderboard: true,
    event_memories: true,
    group_reveal: true,
    prevent_reciprocal: true,
    reveal_mode: "INDIVIDUAL" as "INDIVIDUAL" | "GROUP" | "SEQUENTIAL",
  });

  // Step 5: Created Event + Invitations
  const [created, setCreated] = useState<{
    eventId: string;
    token: string;
    joinCode: string;
    qrDataUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const toggleFlag = (key: Exclude<keyof typeof config, "reveal_mode">) => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCreate = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          event_type: "SECRET_SANTA",
          theme,
          currency_code: currencyCode,
          minimum_budget: Number(minBudget) || 0,
          maximum_budget: Number(maxBudget) || 0,
          registration_deadline: new Date(registrationDeadline).toISOString(),
          draw_at: new Date(drawAt).toISOString(),
          gift_exchange_at: new Date(giftExchangeAt).toISOString(),
          reveal_at: new Date(revealAt).toISOString(),
          timezone: tz,
          visibility: "INVITE_ONLY",
          delivery_method: deliveryMethod,
          configuration: {
            ...config,
            organisation_name: organisationName,
            additional_instructions: additionalInstructions,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check all fields and try again.");
        return;
      }

      const inviteUrl = `${window.location.origin}/join/${data.invitation.token}`;
      const qrDataUrl = await QRCode.toDataURL(inviteUrl, {
        width: 220,
        margin: 2,
        color: { dark: "#193E35", light: "#FFF9F0" },
      });

      setCreated({
        eventId: data.event.id,
        token: data.invitation.token,
        joinCode: data.invitation.join_code,
        qrDataUrl,
      });
      setStep(5);
    } catch {
      setError("Network error while creating circle.");
    } finally {
      setSubmitting(false);
    }
  };

  const inviteUrl =
    created && typeof window !== "undefined"
      ? `${window.location.origin}/join/${created.token}`
      : "";

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareWhatsApp = () => {
    const text = `You're invited to "${name}" on likewise. (Secretly Yours)! Join our Secret Santa circle here: ${inviteUrl} — or use code ${created?.joinCode}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const nativeShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: `${name} — likewise.`,
        text: `Join our Secret Santa circle "${name}" (code: ${created?.joinCode})`,
        url: inviteUrl,
      });
    } else {
      await copyInvite();
    }
  };

  const stepLabels = ["Basics", "Budget", "Timeline", "Experience", "Invite"];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <Badge tone="gold">
          <Sparkles className="h-3.5 w-3.5" /> Step {step} of 5 · {stepLabels[step - 1]}
        </Badge>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          {step === 5 ? "Your circle is live!" : "Create a Secret Santa Circle"}
        </h1>
        <div className="grid grid-cols-5 gap-1.5 pt-2">
          {stepLabels.map((l, idx) => (
            <div
              key={l}
              className={`h-1.5 rounded-full transition-colors ${
                idx + 1 <= step ? "bg-forest-500" : "bg-forest-700/15"
              }`}
            />
          ))}
        </div>
      </div>

      <Card className="p-6 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <Input
              label="Circle name"
              required
              placeholder="e.g. Lagos Design Crew — Secretly Yours"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Textarea
              label="Description"
              placeholder="Share the vibe, theme, or special notes for your group..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              label="Organisation, team, or friend group (optional)"
              placeholder="e.g. Studio North, Uni Friends, Adeyemi Family"
              value={organisationName}
              onChange={(e) => setOrganisationName(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Seasonal Theme
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                <option value="secretly-yours">Secretly Yours — Forest & Gold (Christmas 2026)</option>
                <option value="warm-minimal">Warm Minimal — Year-Round Gifting</option>
              </select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Currency</label>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Minimum budget"
                type="number"
                min={0}
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
              />
              <Input
                label="Maximum budget"
                type="number"
                min={0}
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Gift delivery method
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["PHYSICAL", "REMOTE", "HYBRID"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDeliveryMethod(m)}
                    className={`rounded-2xl border py-2.5 text-xs font-semibold transition-colors ${
                      deliveryMethod === m
                        ? "bg-forest-700 text-white border-forest-700"
                        : "bg-cream-surface text-ink border-forest-700/15"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              label="Additional gifting rules (optional)"
              placeholder="e.g. Handmade gifts welcome! Drop gifts at reception by Dec 20."
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-ink-muted">
              Times are stored in UTC and automatically displayed in each participant’s local timezone.
            </p>
            <Input
              label="Registration deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
            />
            <Input
              label="Secret Draw date & time"
              type="datetime-local"
              value={drawAt}
              onChange={(e) => setDrawAt(e.target.value)}
            />
            <Input
              label="Gift exchange date"
              type="datetime-local"
              value={giftExchangeAt}
              onChange={(e) => setGiftExchangeAt(e.target.value)}
            />
            <Input
              label="Grand Reveal date & time (server-enforced)"
              type="datetime-local"
              value={revealAt}
              onChange={(e) => setRevealAt(e.target.value)}
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              Choose which interactive Secretly Yours experiences to enable for your circle:
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {(
                [
                  ["anonymous_messaging", "Anonymous Messaging"],
                  ["gift_discovery", "Gift Vibe Discovery"],
                  ["wishlist", "Personal Wishlists"],
                  ["clues", "Mystery Clues"],
                  ["guess_your_santa", "Guess Your Santa"],
                  ["daily_challenges", "Daily Challenges"],
                  ["leaderboard", "Playful Leaderboard"],
                  ["event_memories", "Private Event Memories"],
                  ["group_reveal", "Group Reveal"],
                  ["prevent_reciprocal", "Avoid Reciprocal Pairs (A↔B)"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-2xl border border-forest-700/15 bg-cream px-3.5 py-3 text-sm cursor-pointer"
                >
                  <span className="font-medium text-ink">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config[key])}
                    onChange={() => toggleFlag(key)}
                    className="h-4 w-4 accent-forest-700"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="block text-sm font-medium text-ink">
                Grand Reveal Mode
              </label>
              <select
                value={config.reveal_mode}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    reveal_mode: e.target.value as "INDIVIDUAL" | "GROUP" | "SEQUENTIAL",
                  }))
                }
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                <option value="INDIVIDUAL">Mode A — Individual Reveal at Reveal Time</option>
                <option value="GROUP">Mode B — Organiser-Triggered Group Reveal</option>
                <option value="SEQUENTIAL">Mode C — Sequential Reveal</option>
              </select>
            </div>
          </div>
        )}

        {step === 5 && created && (
          <div className="space-y-6 text-center">
            <div className="inline-flex flex-col items-center gap-3 rounded-3xl bg-cream-beige/70 p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={created.qrDataUrl}
                alt="Circle invitation QR code"
                className="rounded-2xl border border-forest-700/15 shadow-soft"
                width={200}
                height={200}
              />
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <QrCode className="h-4 w-4" /> Scan to join circle
              </div>
              <div className="rounded-2xl bg-forest-700 text-festive-gold px-5 py-2 font-mono text-lg font-bold tracking-widest">
                {created.joinCode}
              </div>
            </div>

            <div className="rounded-2xl border border-forest-700/15 bg-cream p-3 flex items-center justify-between gap-2 text-left">
              <span className="text-xs text-ink-muted truncate">{inviteUrl}</span>
              <Button size="sm" variant="secondary" onClick={copyInvite}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Button variant="primary" onClick={shareWhatsApp}>
                Share on WhatsApp
              </Button>
              <Button variant="outline" onClick={nativeShare}>
                <Share2 className="h-4 w-4" /> Native Share
              </Button>
            </div>

            <Link href={`/events/${created.eventId}/organiser`} className="block pt-2">
              <Button variant="gold" size="lg" className="w-full">
                Open Organiser Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-festive-red bg-festive-red/10 p-3 rounded-xl">
            {error}
          </p>
        )}

        {step < 5 && (
          <div className="flex items-center justify-between pt-3 border-t border-forest-700/10">
            <Button
              variant="ghost"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>

            {step < 4 ? (
              <Button
                onClick={() => {
                  if (step === 1 && name.trim().length < 2) {
                    setError("Please enter a circle name (at least 2 characters).");
                    return;
                  }
                  if (step === 2 && Number(maxBudget) < Number(minBudget)) {
                    setError("Maximum budget must be at least the minimum budget.");
                    return;
                  }
                  setError(null);
                  setStep((s) => s + 1);
                }}
              >
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="gold" loading={submitting} onClick={handleCreate}>
                Create Circle & Generate Invite
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}


"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Copy,
  Link2,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trash2,
  UserMinus,
} from "lucide-react";
import QRCode from "qrcode";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { EVENT_STATUS_LABELS, hasActiveAssignments } from "@/lib/domain/event-lifecycle";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/format";
import type { EventAnnouncement, EventRecord, GiftProgressStatus } from "@/types/domain";

interface OrganiserData {
  event: EventRecord;
  participants: Array<{
    member_id: string;
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    role: string;
    membership_status: string;
    onboarding_completed: boolean;
    discovery_completed: boolean;
    wishlist_count: number;
  }>;
  exclusions: Array<{
    id: string;
    giver_member_id: string;
    giver_name: string;
    excluded_recipient_member_id: string;
    excluded_name: string;
  }>;
  invitations: Array<{
    id: string;
    expires_at: string;
    usage_count: number;
    maximum_uses: number | null;
  }>;
  draw: {
    version_number: number;
    published_at: string | null;
    viewed_count: number;
    total_assignments: number;
  } | null;
  readiness: {
    counts: Record<GiftProgressStatus, number>;
    ready_percentage: number;
  };
  analytics: {
    total_participants: number;
    discovery_completed_count: number;
    wishlist_completed_count: number;
    total_messages_exchanged: number;
    total_challenge_completions: number;
  };
  announcements: EventAnnouncement[];
}

export default function OrganiserDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<OrganiserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Exclusions form
  const [giverId, setGiverId] = useState("");
  const [excludedId, setExcludedId] = useState("");
  const [bidirectional, setBidirectional] = useState(true);

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  // Event settings editor
  const [editName, setEditName] = useState("");
  const [editCurrency, setEditCurrency] = useState("INR");
  const [editMinBudget, setEditMinBudget] = useState("500");
  const [editMaxBudget, setEditMaxBudget] = useState("2000");
  const [editRevealAt, setEditRevealAt] = useState("");

  // Generated invite display
  const [newInvite, setNewInvite] = useState<{
    token: string;
    joinCode: string;
    qr: string;
  } | null>(null);

  // Reset confirmation modal
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${id}/organiser`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Access denied.");
      setData(json);
      setEditName(json.event.name || "");
      setEditCurrency(json.event.currency_code || "INR");
      setEditMinBudget(String(json.event.minimum_budget ?? 0));
      setEditMaxBudget(String(json.event.maximum_budget ?? 0));
      setEditRevealAt((json.event.reveal_at || "").slice(0, 16));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const showToast = (msg: string) => {
    setToast(msg);
    setError(null);
    setTimeout(() => setToast(null), 4000);
  };

  const generateInvite = async (revokeExisting = false) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revoke_existing: revokeExisting }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      const url = `${window.location.origin}/join/${json.invitation.token}`;
      const qr = await QRCode.toDataURL(url, { width: 180 });
      setNewInvite({
        token: json.invitation.token,
        joinCode: json.invitation.join_code,
        qr,
      });
      showToast("Fresh invitation link & code generated.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const addExclusion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giverId || !excludedId || giverId === excludedId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/exclusions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giver_member_id: giverId,
          excluded_recipient_member_id: excludedId,
          bidirectional,
        }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast("Matching exclusion saved.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const deleteExclusion = async (exclusionId: string) => {
    await fetch(`/api/events/${id}/exclusions?exclusionId=${exclusionId}`, {
      method: "DELETE",
    });
    await load();
  };

  const removeParticipant = async (memberId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/participants/${memberId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast("Participant removed.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const validateDraw = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/draw/validate`, { method: "POST" });
      const json = await res.json();
      if (json.feasible) {
        showToast(`Feasible! All ${json.eligible_count} participants can be matched cleanly.`);
      } else {
        setError(json.reason || "Constraints are incompatible.");
      }
    } finally {
      setBusy(false);
    }
  };

  const runDraw = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/draw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: true }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast(`Secret Santa Draw v${json.version_number} sealed & notifications sent!`);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const confirmResetDraw = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/draw/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm_notify_participants: true }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      setResetModalOpen(false);
      showToast("Draw reset & participants notified. Obsolete chats invalidated.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const toggleRegistration = async (reopen: boolean) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/close-registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reopen }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast(reopen ? "Registration reopened." : "Registration closed.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const startGrandReveal = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/reveal/start`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast("Grand Reveal is now LIVE for all participants!");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const sendReminder = async (kind: "DISCOVERY" | "GIFT_PREPARATION") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/reminders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast(`Reminder sent to ${json.sent_count} participant(s).`);
    } finally {
      setBusy(false);
    }
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/announcements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: annTitle, body: annBody }),
      });
      if (res.ok) {
        setAnnTitle("");
        setAnnBody("");
        showToast("Announcement broadcasted to circle!");
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const saveEventSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          currency_code: editCurrency,
          minimum_budget: Number(editMinBudget) || 0,
          maximum_budget: Number(editMaxBudget) || 0,
          ...(editRevealAt ? { reveal_at: new Date(editRevealAt).toISOString() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error || "Could not save settings.");
      showToast("Christmas Secret Santa details updated!");
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <h1 className="font-serif text-2xl font-bold text-festive-red">Organiser Only</h1>
        <p className="text-sm text-ink-muted">{error}</p>
        <Link href={`/events/${id}`}>
          <Button variant="secondary">Back to Circle</Button>
        </Link>
      </Card>
    );
  }

  const { event, participants, exclusions, draw, readiness, analytics } = data;
  const drawn = hasActiveAssignments(event.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={`/events/${id}`}
            className="text-xs font-medium text-forest-700 hover:underline"
          >
            ← Back to {event.name}
          </Link>
          <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream mt-1">
            Organiser Dashboard
          </h1>
        </div>
        <Badge tone={EVENT_STATUS_LABELS[event.status].tone}>
          {EVENT_STATUS_LABELS[event.status].label}
        </Badge>
      </div>

      {/* Privacy Notice for Organiser */}
      <div className="rounded-2xl bg-forest-700/8 border border-forest-700/15 p-3.5 text-xs text-ink flex items-center gap-2.5">
        <ShieldAlert className="h-4 w-4 text-forest-700 shrink-0" />
        <span>
          <strong>Confidentiality Guarantee:</strong> To keep the magic fair, organisers
          cannot view individual Santa assignments or private anonymous messages—only aggregate readiness metrics.
        </span>
      </div>

      {toast && (
        <div role="status" className="rounded-2xl bg-forest-700 text-cream px-4 py-3 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-festive-gold" /> {toast}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-2xl bg-festive-red/15 text-festive-red px-4 py-3 text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Engagement Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Participants</p>
          <p className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            {analytics.total_participants}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Discovery Done</p>
          <p className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            {analytics.discovery_completed_count}/{analytics.total_participants}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Gift Readiness</p>
          <p className="font-serif text-3xl font-bold text-forest-500">
            {readiness.ready_percentage}%
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Anon Messages Sent</p>
          <p className="font-serif text-3xl font-bold text-festive-gold">
            {analytics.total_messages_exchanged}
          </p>
        </Card>
      </div>

      {/* Draw & Lifecycle Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-bold text-ink">
            Secret Draw & Event Controls
          </h2>
          {draw && (
            <Badge tone="gold">
              Draw v{draw.version_number} · {draw.viewed_count}/{draw.total_assignments} opened
            </Badge>
          )}
        </div>

        <ProgressBar value={readiness.ready_percentage} />

        <div className="flex flex-wrap gap-2.5">
          {!drawn && (
            <>
              <Button variant="secondary" loading={busy} onClick={validateDraw}>
                Validate Constraints
              </Button>
              <Button variant="gold" loading={busy} onClick={runDraw}>
                <Shuffle className="h-4 w-4" /> Seal & Publish Secret Draw
              </Button>
              {event.status === "REGISTRATION_OPEN" ? (
                <Button variant="outline" loading={busy} onClick={() => toggleRegistration(false)}>
                  Close Registration
                </Button>
              ) : event.status === "REGISTRATION_CLOSED" ? (
                <Button variant="outline" loading={busy} onClick={() => toggleRegistration(true)}>
                  Reopen Registration
                </Button>
              ) : null}
            </>
          )}

          {drawn && event.status !== "REVEALED" && event.status !== "COMPLETED" && (
            <>
              <Button variant="gold" loading={busy} onClick={startGrandReveal}>
                <Sparkles className="h-4 w-4" /> Trigger Grand Reveal Now
              </Button>
              <Button
                variant="outline"
                loading={busy}
                onClick={() => setResetModalOpen(true)}
              >
                <RotateCcw className="h-4 w-4" /> Controlled Draw Reset
              </Button>
            </>
          )}

          <Button
            variant="secondary"
            loading={busy}
            onClick={() => sendReminder(drawn ? "GIFT_PREPARATION" : "DISCOVERY")}
          >
            <Bell className="h-4 w-4" /> Send Readiness Reminder
          </Button>
        </div>
      </Card>

      {/* Customise Event Name, Budget & Reveal Date */}
      <Card className="space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">
          Christmas Event Settings
        </h2>
        <form onSubmit={saveEventSettings} className="grid sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Input
              label="Event Title"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">Currency</label>
            <select
              value={editCurrency}
              onChange={(e) => setEditCurrency(e.target.value)}
              className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Grand Reveal Date & Time"
            type="datetime-local"
            value={editRevealAt}
            onChange={(e) => setEditRevealAt(e.target.value)}
          />
          <Input
            label="Minimum Budget"
            type="number"
            min={0}
            value={editMinBudget}
            onChange={(e) => setEditMinBudget(e.target.value)}
          />
          <Input
            label="Maximum Budget"
            type="number"
            min={0}
            value={editMaxBudget}
            onChange={(e) => setEditMaxBudget(e.target.value)}
          />
          <div className="sm:col-span-2">
            <Button type="submit" loading={busy}>
              Save Event Details
            </Button>
          </div>
        </form>
      </Card>

      {/* Invitations */}
      {!drawn && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Link2 className="h-5 w-5 text-forest-600" /> Invite Participants
            </h2>
            <div className="flex gap-2">
              <Button size="sm" loading={busy} onClick={() => generateInvite(false)}>
                Generate New Link
              </Button>
              <Button
                size="sm"
                variant="outline"
                loading={busy}
                onClick={() => generateInvite(true)}
              >
                Regenerate & Revoke Old
              </Button>
            </div>
          </div>

          {newInvite && (
            <div className="rounded-2xl bg-cream-beige/70 p-4 flex flex-col sm:flex-row items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={newInvite.qr} alt="QR Invite" className="rounded-xl" width={120} height={120} />
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs font-semibold text-forest-700">
                  Join Code: <span className="font-mono text-base">{newInvite.joinCode}</span>
                </p>
                <p className="text-xs text-ink-muted break-all">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/join/${newInvite.token}`
                    : ""}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `${window.location.origin}/join/${newInvite.token}`
                    );
                    showToast("Invite link copied!");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Invite Link
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Matching Exclusions */}
      {!drawn && (
        <Card className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-ink">
            Matching Exclusions
          </h2>
          <form onSubmit={addExclusion} className="grid sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Participant A
              </label>
              <select
                value={giverId}
                onChange={(e) => setGiverId(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                <option value="">Select member...</option>
                {participants.map((p) => (
                  <option key={p.member_id} value={p.member_id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Cannot draw Participant B
              </label>
              <select
                value={excludedId}
                onChange={(e) => setExcludedId(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                <option value="">Select member...</option>
                {participants.map((p) => (
                  <option key={p.member_id} value={p.member_id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={bidirectional}
                  onChange={(e) => setBidirectional(e.target.checked)}
                />
                Mutual
              </label>
              <Button type="submit" size="sm" loading={busy} className="flex-1">
                Add Rule
              </Button>
            </div>
          </form>

          {exclusions.length > 0 && (
            <div className="space-y-2">
              {exclusions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-2xl bg-cream px-3.5 py-2 text-xs"
                >
                  <span>
                    <strong>{ex.giver_name}</strong> cannot draw{" "}
                    <strong>{ex.excluded_name}</strong>
                  </span>
                  <button
                    onClick={() => deleteExclusion(ex.id)}
                    className="text-festive-red hover:opacity-75 p-1"
                    aria-label="Remove exclusion"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Participant Readiness Table */}
      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-bold text-ink">
          Participant Readiness ({participants.length})
        </h2>
        <div className="divide-y divide-forest-700/10">
          {participants.map((p) => (
            <div
              key={p.member_id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Avatar name={p.display_name} src={p.avatar_url} size="sm" />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {p.display_name}{" "}
                    {p.role === "ORGANISER" && <Badge tone="gold">Organiser</Badge>}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {p.discovery_completed ? "✓ Discovery done" : "○ Discovery pending"} ·{" "}
                    {p.wishlist_count} wishlist items
                  </p>
                </div>
              </div>
              {!drawn && p.role !== "ORGANISER" && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-festive-red"
                  onClick={() => removeParticipant(p.member_id)}
                >
                  <UserMinus className="h-4 w-4" /> Remove
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Post Announcement */}
      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-festive-red" /> Send Circle Announcement
        </h2>
        <form onSubmit={postAnnouncement} className="space-y-3">
          <Input
            label="Headline"
            placeholder="e.g. Gift exchange venue confirmed!"
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
          />
          <Textarea
            label="Message"
            placeholder="Share details with everyone in the circle..."
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
          />
          <Button type="submit" loading={busy}>
            Broadcast Announcement
          </Button>
        </form>
      </Card>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Confirm Controlled Draw Reset"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted leading-relaxed">
            Resetting the draw will invalidate the current draw version, close existing
            anonymous conversations, and notify all participants that a new draw is coming.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={confirmResetDraw}>
              Invalidate & Notify All
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


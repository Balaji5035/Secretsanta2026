"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Layers,
  Link2,
  Megaphone,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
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
import { SantaEmblem } from "@/components/features/ChristmasEffects";
import { EVENT_STATUS_LABELS, hasActiveAssignments } from "@/lib/domain/event-lifecycle";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/format";
import type { EventAnnouncement, EventRecord, GiftProgressStatus } from "@/types/domain";

interface MatchRow {
  assignment_id: string;
  santa_user_id: string;
  santa_name: string;
  santa_username: string;
  recipient_name: string;
  recipient_username: string;
  viewed_assignment: boolean;
  gift_status: GiftProgressStatus;
  progress_updated_at: string;
}

interface OrganiserData {
  event: EventRecord;
  participants: Array<{
    member_id: string;
    user_id: string;
    username?: string;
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
  matches_tracker?: MatchRow[];
  persistent_storage_configured?: boolean;
  all_circles?: Array<{
    id: string;
    name: string;
    status: string;
    participant_count: number;
  }>;
  unassigned_users_count?: number;
}

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const GIFT_STATUS_BADGE: Record<
  GiftProgressStatus,
  { label: string; tone: "red" | "gold" | "forest" | "neutral" }
> = {
  NOT_STARTED: { label: "Not Started ⚠️", tone: "red" },
  EXPLORING_IDEAS: { label: "Exploring Ideas", tone: "red" },
  GIFT_SELECTED: { label: "Gift Selected", tone: "gold" },
  GIFT_PURCHASED: { label: "Gift Purchased", tone: "gold" },
  GIFT_PREPARED: { label: "Wrapped & Prepared", tone: "forest" },
  READY_FOR_EXCHANGE: { label: "Ready to Give", tone: "forest" },
  GIFT_DELIVERED: { label: "Gift Delivered ✓", tone: "forest" },
};

export default function OrganiserDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<OrganiserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Match tracker visibility toggle (so Admin doesn't accidentally expose on screen share)
  const [showMatches, setShowMatches] = useState(true);

  // Exclusions form
  const [giverId, setGiverId] = useState("");
  const [excludedId, setExcludedId] = useState("");
  const [bidirectional, setBidirectional] = useState(true);

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  // Event settings editor
  const [editName, setEditName] = useState("");
  const [editCurrency, setEditCurrency] = useState("NGN");
  const [editMinBudget, setEditMinBudget] = useState("15000");
  const [editMaxBudget, setEditMaxBudget] = useState("30000");
  const [editRegDeadline, setEditRegDeadline] = useState("");
  const [editDrawAt, setEditDrawAt] = useState("");
  const [editGiftExchangeAt, setEditGiftExchangeAt] = useState("");
  const [editRevealAt, setEditRevealAt] = useState("");

  // Generated invite display
  const [newInvite, setNewInvite] = useState<{
    token: string;
    joinCode: string;
    qr: string;
    expiresAt: string;
  } | null>(null);

  // Reset draw confirmation modal
  const [resetModalOpen, setResetModalOpen] = useState(false);

  // Admin Password Reset Modal
  const [pwResetUser, setPwResetUser] = useState<{
    user_id: string;
    display_name: string;
    username?: string;
  } | null>(null);
  const [newUserPassword, setNewUserPassword] = useState("");
  const [resetSuccessInfo, setResetSuccessInfo] = useState<string | null>(null);

  // Create New Circle (Late Joinees) Modal
  const [newCircleOpen, setNewCircleOpen] = useState(false);
  const [newCircleName, setNewCircleName] = useState("Tolaram Secret Santa — Late Joinees Circle");
  const [newCircleDesc, setNewCircleDesc] = useState(
    "Second Secret Santa circle for late joinees (minimum 3 participants to draw)."
  );
  const [autoEnrollUnassigned, setAutoEnrollUnassigned] = useState(true);

  // Bulk Import Participants Modal
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkLines, setBulkLines] = useState("");
  const [bulkDefaultPassword, setBulkDefaultPassword] = useState("Tolaram@2026");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${id}/organiser`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Admin access required.");
      setData(json);
      setEditName(json.event.name || "");
      setEditCurrency(json.event.currency_code || "NGN");
      setEditMinBudget(String(json.event.minimum_budget ?? 0));
      setEditMaxBudget(String(json.event.maximum_budget ?? 0));
      setEditRegDeadline(toLocalDateTimeInput(json.event.registration_deadline));
      setEditDrawAt(toLocalDateTimeInput(json.event.draw_at));
      setEditGiftExchangeAt(toLocalDateTimeInput(json.event.gift_exchange_at));
      setEditRevealAt(toLocalDateTimeInput(json.event.reveal_at));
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
    setTimeout(() => setToast(null), 4500);
  };

  const generateInvite = async (revokeExisting = false) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revoke_existing: revokeExisting,
          ...(data?.event.registration_deadline
            ? { expires_at: data.event.registration_deadline }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error || "Could not generate invitation.");
      const url = `${window.location.origin}/join/${json.invitation.token}`;
      const qr = await QRCode.toDataURL(url, {
        width: 220,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#991B1B", light: "#FFF8F7" },
      });
      setNewInvite({
        token: json.invitation.token,
        joinCode: json.invitation.join_code,
        qr,
        expiresAt: json.invitation.expires_at,
      });
      showToast("Fresh invitation link & QR code generated.");
      await load();
    } catch (err) {
      setError((err as Error).message || "Could not generate QR code.");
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
        showToast(
          `Feasible! All ${json.eligible_count} participants (excluding Admin) can be matched cleanly.`
        );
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
      showToast(
        `Tolaram Secret Draw v${json.version_number} sealed for ${json.participant_count} participants!`
      );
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
      showToast("Draw reset & participants notified.");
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
      showToast("Christmas Grand Reveal is now LIVE for all participants!");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const sendReminder = async (
    kind: "DISCOVERY" | "GIFT_PREPARATION",
    targetUserId?: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${id}/reminders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, target_user_id: targetUserId }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      showToast(
        targetUserId
          ? "Personal gift nudge sent to that Santa! 🎅"
          : `Reminder sent to ${json.sent_count} participant(s).`
      );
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
        showToast("Announcement broadcasted to all participants!");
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
          ...(editRegDeadline
            ? { registration_deadline: new Date(editRegDeadline).toISOString() }
            : {}),
          ...(editDrawAt ? { draw_at: new Date(editDrawAt).toISOString() } : {}),
          ...(editGiftExchangeAt
            ? { gift_exchange_at: new Date(editGiftExchangeAt).toISOString() }
            : {}),
          ...(editRevealAt ? { reveal_at: new Date(editRevealAt).toISOString() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) return setError(json.error || "Could not save settings.");
      if (json.event) {
        setData((prev) => (prev ? { ...prev, event: json.event } : prev));
      }
      showToast("Tolaram Secret Santa details updated!");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const generateTempPassword = () => {
    const num = Math.floor(1000 + Math.random() * 9000);
    setNewUserPassword(`Tolaram@${num}`);
  };

  const handleAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwResetUser || newUserPassword.trim().length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: pwResetUser.user_id,
          new_password: newUserPassword.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not reset password.");
        return;
      }
      setResetSuccessInfo(
        `Password for ${json.display_name} (@${json.username}) reset to: ${newUserPassword.trim()}`
      );
      showToast(`Password updated for ${json.display_name}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircleName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const now = Date.now();
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCircleName.trim(),
          description: newCircleDesc.trim() || undefined,
          currency_code: data?.event.currency_code || "NGN",
          minimum_budget: data?.event.minimum_budget ?? 15000,
          maximum_budget: data?.event.maximum_budget ?? 30000,
          registration_deadline: new Date(now + 7 * 86400_000).toISOString(),
          draw_at: new Date(now + 8 * 86400_000).toISOString(),
          gift_exchange_at: new Date(now + 14 * 86400_000).toISOString(),
          reveal_at: new Date(now + 15 * 86400_000).toISOString(),
          timezone: data?.event.timezone || "Asia/Kolkata",
          visibility: "INVITE_ONLY",
          delivery_method: "HYBRID",
          auto_enroll_unassigned: autoEnrollUnassigned,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not create new circle.");
        return;
      }
      setNewCircleOpen(false);
      const enrolledNote =
        json.auto_enrolled_count > 0
          ? ` (${json.auto_enrolled_count} unassigned joinee${json.auto_enrolled_count === 1 ? "" : "s"} auto-enrolled!)`
          : "";
      showToast(`New circle created${enrolledNote}`);
      router.push(`/events/${json.event.id}/organiser`);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not restore backup file.");
        return;
      }
      showToast(
        `Restored ${json.profiles_count} profile(s) & ${json.events_count} circle(s) from BCP backup!`
      );
      await load();
    } catch (err) {
      setError((err as Error).message || "Invalid JSON backup file.");
    } finally {
      setBusy(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkLines.trim() || bulkDefaultPassword.trim().length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: id,
          default_password: bulkDefaultPassword.trim(),
          raw_lines: bulkLines,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not import participants.");
        return;
      }
      setBulkImportOpen(false);
      setBulkLines("");
      showToast(
        `Imported ${json.created_count} new account(s), enrolled ${json.enrolled_count} into circle!`
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <h1 className="font-serif text-2xl font-bold text-festive-red">Admin Only</h1>
        <p className="text-sm text-ink-muted">{error}</p>
        <Link href="/home">
          <Button variant="secondary">Back to App</Button>
        </Link>
      </Card>
    );
  }

  const { event, participants, exclusions, draw, readiness, analytics, matches_tracker } = data;
  const drawn = hasActiveAssignments(event.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SantaEmblem size="md" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-600">
              Admin Workspace · Non-Participant
            </p>
            <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
              {event.name}
            </h1>
          </div>
        </div>
        <Badge tone={EVENT_STATUS_LABELS[event.status].tone}>
          {EVENT_STATUS_LABELS[event.status].label}
        </Badge>
      </div>

      {/* Multi-Circle Switcher & Late Joinees Circle Creation */}
      <Card className="p-4 border-festive-gold/30 bg-cream-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-forest-700 flex items-center gap-1.5 mr-1">
              <Layers className="h-4 w-4 text-festive-red" /> Circles:
            </span>
            {(data.all_circles || [{ id: event.id, name: event.name, status: event.status, participant_count: participants.length }]).map((circle) => {
              const active = circle.id === event.id;
              return (
                <Link
                  key={circle.id}
                  href={`/events/${circle.id}/organiser`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all border ${active
                      ? "bg-festive-red text-white border-festive-red shadow-sm"
                      : "bg-cream text-ink border-forest-700/15 hover:border-festive-red/40"
                    }`}
                >
                  <span className="truncate max-w-[180px]">{circle.name}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-forest-50 text-forest-700"
                      }`}
                  >
                    {circle.participant_count}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {typeof data.unassigned_users_count === "number" && data.unassigned_users_count > 0 && (
              <Badge tone="gold">
                {data.unassigned_users_count} unassigned late joinee{data.unassigned_users_count === 1 ? "" : "s"}
              </Badge>
            )}
            <Button
              size="sm"
              variant="gold"
              onClick={() => {
                const count = (data.all_circles?.length || 1) + 1;
                setNewCircleName(`Tolaram Secret Santa — Circle ${count} (Late Joinees)`);
                setNewCircleOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Circle (Late Joinees)
            </Button>
          </div>
        </div>
      </Card>

      {/* Vercel Shared Persistence Advisory */}
      {data.persistent_storage_configured === false && (
        <div className="rounded-2xl bg-festive-gold/20 border border-festive-gold/50 p-4 text-xs text-ink flex items-start gap-3">
          <Database className="h-4 w-4 text-forest-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-forest-800">
              Important for Vercel Multi-User Persistence:
            </p>
            <p className="text-ink-muted mt-0.5 leading-relaxed">
              No remote database is connected yet. On Vercel serverless, attach a free{" "}
              <strong>Upstash Redis</strong> store in{" "}
              <strong>Vercel Dashboard → Storage → Create Database → Upstash Redis</strong>{" "}
              (it automatically adds <code>KV_REST_API_URL</code> &{" "}
              <code>KV_REST_API_TOKEN</code>) and redeploy so participants never disappear
              when events are updated across serverless instances.
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="rounded-2xl bg-forest-700 text-white px-4 py-3 text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-festive-gold" /> {toast}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-festive-red/15 text-festive-red px-4 py-3 text-sm font-medium flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Participants (Excl. Admin)</p>
          <p className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            {analytics.total_participants}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Vibe Discovery Done</p>
          <p className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            {analytics.discovery_completed_count}/{analytics.total_participants}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Gifts Prepared/Given</p>
          <p className="font-serif text-3xl font-bold text-forest-600">
            {readiness.ready_percentage}%
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">Anon Chats Exchanged</p>
          <p className="font-serif text-3xl font-bold text-festive-gold">
            {analytics.total_messages_exchanged}
          </p>
        </Card>
      </div>

      {/* Secret Draw & Lifecycle Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              🎅 Secret Draw & Grand Reveal Controls
            </h2>
            <p className="text-xs text-ink-muted">
              Admin is automatically excluded from participating in the draw. Minimum 3 participants required.
            </p>
          </div>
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
                Validate Participants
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
                <RotateCcw className="h-4 w-4" /> Reset Draw
              </Button>
            </>
          )}

          <Button
            variant="secondary"
            loading={busy}
            onClick={() => sendReminder(drawn ? "GIFT_PREPARATION" : "DISCOVERY")}
          >
            <Bell className="h-4 w-4" /> Remind All Participants
          </Button>
        </div>
      </Card>

      {/* ADMIN-ONLY SECRET MATCHES & GIFT ACCOUNTABILITY TRACKER */}
      <Card id="matches" warm className="space-y-4 border-forest-700/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Eye className="h-5 w-5 text-forest-700" /> Secret Matches & Gift Accountability Tracker
            </h2>
            <p className="text-xs text-ink-muted">
              Admin-only view so you can verify every Secret Santa is actively preparing & delivering their gift.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowMatches((v) => !v)}
          >
            {showMatches ? (
              <>
                <EyeOff className="h-4 w-4" /> Hide Matches
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" /> Show Matches
              </>
            )}
          </Button>
        </div>

        {!matches_tracker || matches_tracker.length === 0 ? (
          <p className="text-sm text-ink-muted py-2">
            No active matches yet. Once at least 3 participants sign up and you click{" "}
            <strong>Seal & Publish Secret Draw</strong>, every Santa → Recipient pairing and gift
            delivery status will appear here.
          </p>
        ) : !showMatches ? (
          <p className="text-xs text-ink-muted italic">
            Matches are hidden for privacy while screen-sharing. Click “Show Matches” to inspect.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-forest-700/15 text-ink-muted">
                  <th className="py-2.5 pr-3 font-semibold">Secret Santa (Giver)</th>
                  <th className="py-2.5 pr-3 font-semibold">Assigned Recipient</th>
                  <th className="py-2.5 pr-3 font-semibold">Opened?</th>
                  <th className="py-2.5 pr-3 font-semibold">Gift Status</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-700/10">
                {matches_tracker.map((row) => {
                  const badge = GIFT_STATUS_BADGE[row.gift_status];
                  const needsNudge =
                    row.gift_status === "NOT_STARTED" ||
                    row.gift_status === "EXPLORING_IDEAS";
                  return (
                    <tr key={row.assignment_id} className="bg-cream-surface/60">
                      <td className="py-3 pr-3 font-semibold text-ink">
                        🎅 {row.santa_name}
                        {row.santa_username && (
                          <span className="block text-[10px] font-normal text-ink-muted">
                            @{row.santa_username}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-ink">
                        🎁 {row.recipient_name}
                        {row.recipient_username && (
                          <span className="block text-[10px] text-ink-muted">
                            @{row.recipient_username}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        {row.viewed_assignment ? (
                          <Badge tone="forest">Viewed</Badge>
                        ) : (
                          <Badge tone="red">Not Opened</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant={needsNudge ? "danger" : "ghost"}
                          loading={busy}
                          onClick={() =>
                            sendReminder("GIFT_PREPARATION", row.santa_user_id)
                          }
                        >
                          Nudge Santa
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Business Continuity Plan (BCP) Database Backup */}
      <Card className="p-5 space-y-3 border-forest-700/20 bg-cream-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-forest-700 flex items-center gap-2">
              <Database className="h-5 w-5 text-forest-700" />
              Database Backup (BCP)
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Download an offline snapshot right after running the match so assignments and gift
              statuses are safely backed up for Business Continuity.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/admin/backup?format=matches-csv&eventId=${encodeURIComponent(id)}`}
              download
            >
              <Button size="sm" variant="secondary">
                <FileSpreadsheet className="h-4 w-4" /> Download Matches CSV (Excel)
              </Button>
            </a>
            <a href="/api/admin/backup?format=json" download>
              <Button size="sm" variant="outline">
                <Download className="h-4 w-4" /> Download Full DB (JSON)
              </Button>
            </a>
            <label className="inline-flex cursor-pointer">
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={handleRestoreBackup}
                disabled={busy}
              />
              <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-forest-700/20 bg-cream px-3.5 py-2 text-xs font-semibold text-forest-700 hover:bg-forest-50 transition-colors">
                <Upload className="h-4 w-4" /> Restore DB (JSON)
              </span>
            </label>
          </div>
        </div>
      </Card>

      {/* Participants & Admin Password Reset */}
      <Card id="participants" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              Registered Participants & Password Reset ({participants.length})
            </h2>
            <p className="text-xs text-ink-muted">
              Reset any participant’s password if they forget it, or remove participants before the draw.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setBulkImportOpen(true)}>
            <Plus className="h-4 w-4" /> Bulk Import Participants
          </Button>
        </div>

        {participants.length === 0 ? (
          <p className="text-sm text-ink-muted py-3">
            No participants registered yet. Share your link or join code{" "}
            <strong className="font-mono text-forest-700">TOLARAM-2026</strong> so your team
            can sign up!
          </p>
        ) : (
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
                      {p.username && (
                        <span className="text-xs font-mono font-normal text-ink-muted">
                          (@{p.username})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {p.discovery_completed ? "✓ Vibe ready" : "○ Vibe pending"} ·{" "}
                      {p.wishlist_count} wishlist item(s)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setPwResetUser({
                        user_id: p.user_id,
                        display_name: p.display_name,
                        username: p.username,
                      });
                      setNewUserPassword("");
                      setResetSuccessInfo(null);
                    }}
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset Password
                  </Button>
                  {!drawn && (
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
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Business Continuity Plan (BCP) Database Backup */}
      <Card className="p-5 space-y-3 border-forest-700/20 bg-cream-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-forest-700 flex items-center gap-2">
              <Database className="h-5 w-5 text-forest-700" />
              Database Backup (BCP)
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Download an offline snapshot right after running the match so assignments and gift
              statuses are safely backed up for Business Continuity.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/admin/backup?format=matches-csv&eventId=${encodeURIComponent(id)}`}
              download
            >
              <Button size="sm" variant="secondary">
                <FileSpreadsheet className="h-4 w-4" /> Download Matches CSV (Excel)
              </Button>
            </a>
            <a href="/api/admin/backup?format=json" download>
              <Button size="sm" variant="outline">
                <Download className="h-4 w-4" /> Download Full DB (JSON)
              </Button>
            </a>
            <label className="inline-flex cursor-pointer">
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={handleRestoreBackup}
                disabled={busy}
              />
              <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-forest-700/20 bg-cream px-3.5 py-2 text-xs font-semibold text-forest-700 hover:bg-forest-50 transition-colors">
                <Upload className="h-4 w-4" /> Restore DB (JSON)
              </span>
            </label>
          </div>
        </div>
      </Card>

      {/* Event Settings Editor */}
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
            label="Registration & Invite Deadline"
            type="datetime-local"
            value={editRegDeadline}
            onChange={(e) => setEditRegDeadline(e.target.value)}
          />
          <Input
            label="Secret Draw Date & Time"
            type="datetime-local"
            value={editDrawAt}
            onChange={(e) => setEditDrawAt(e.target.value)}
          />
          <Input
            label="Gift Exchange Date & Time"
            type="datetime-local"
            value={editGiftExchangeAt}
            onChange={(e) => setEditGiftExchangeAt(e.target.value)}
          />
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
            <div>
              <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <Link2 className="h-5 w-5 text-forest-600" /> Invite Participants
              </h2>
              <p className="text-xs text-ink-muted">
                Default Join Code: <strong className="font-mono text-forest-700">TOLARAM-2026</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" loading={busy} onClick={() => generateInvite(false)}>
                Generate QR & Link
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
              <img src={newInvite.qr} alt="QR Invite" className="rounded-xl border border-forest-700/15 bg-white p-1" width={140} height={140} />
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs font-semibold text-forest-700">
                  Join Code: <span className="font-mono text-base">{newInvite.joinCode}</span>
                </p>
                <p className="text-[11px] text-ink-muted">
                  Invite Valid Until:{" "}
                  <strong>{new Date(newInvite.expiresAt).toLocaleString()}</strong>
                </p>
                <p className="text-xs text-ink-muted break-all">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/join/${newInvite.token}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2">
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
                  <a href={newInvite.qr} download={`tolaram-santa-invite-${newInvite.joinCode}.png`}>
                    <Button size="sm" variant="outline" type="button">
                      <Download className="h-3.5 w-3.5" /> Download QR
                    </Button>
                  </a>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Matching Exclusions */}
      {!drawn && participants.length >= 2 && (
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
                <option value="">Select participant...</option>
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
                <option value="">Select participant...</option>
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

      {/* Broadcast Announcement */}
      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-forest-700" /> Broadcast Announcement
        </h2>
        <form onSubmit={postAnnouncement} className="space-y-3">
          <Input
            label="Headline"
            placeholder="e.g. Gift drop-off table is ready at Reception!"
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
          />
          <Textarea
            label="Message"
            placeholder="Share holiday instructions with all Tolaram participants..."
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
          />
          <Button type="submit" loading={busy}>
            Send Announcement
          </Button>
        </form>
      </Card>

      {/* Controlled Draw Reset Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Confirm Controlled Draw Reset"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted leading-relaxed">
            Resetting the draw will invalidate all current matches and anonymous chats, and
            notify every participant that a new draw will be run.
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

      {/* Admin-Level Password Reset Modal */}
      <Modal
        open={Boolean(pwResetUser)}
        onClose={() => setPwResetUser(null)}
        title={`Reset Password — ${pwResetUser?.display_name || ""}`}
      >
        <form onSubmit={handleAdminPasswordReset} className="space-y-4">
          <p className="text-xs text-ink-muted">
            Set a new temporary password for{" "}
            <strong>
              {pwResetUser?.display_name} (@{pwResetUser?.username})
            </strong>
            . Share it privately with them so they can log back in.
          </p>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Input
                label="New Password (min 6 characters)"
                required
                minLength={6}
                placeholder="e.g. Tolaram@4829"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" onClick={generateTempPassword}>
              Generate
            </Button>
          </div>

          {resetSuccessInfo && (
            <div className="rounded-2xl bg-forest-50 border border-forest-700/20 p-3.5 text-xs text-forest-800 space-y-2">
              <p className="font-semibold flex items-center gap-1.5">
                <Check className="h-4 w-4" /> {resetSuccessInfo}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(newUserPassword.trim());
                  showToast("New password copied to clipboard!");
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy Password
              </Button>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setPwResetUser(null)}>
              Close
            </Button>
            <Button type="submit" variant="gold" loading={busy}>
              <KeyRound className="h-4 w-4" /> Save New Password
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create New Circle (Late Joinees) Modal */}
      <Modal
        open={newCircleOpen}
        onClose={() => setNewCircleOpen(false)}
        title="Create New Secret Santa Circle"
      >
        <form onSubmit={handleCreateCircle} className="space-y-4">
          <p className="text-xs text-ink-muted leading-relaxed">
            Create an independent Secret Santa circle for late joinees (or a separate team). Once
            at least <strong>3 participants</strong> join this circle, you can run a separate Secret
            Santa draw for them without affecting earlier circles.
          </p>
          <Input
            label="Circle Name"
            required
            value={newCircleName}
            onChange={(e) => setNewCircleName(e.target.value)}
            placeholder="e.g. Tolaram Secret Santa — Late Joinees"
          />
          <Textarea
            label="Description"
            rows={2}
            value={newCircleDesc}
            onChange={(e) => setNewCircleDesc(e.target.value)}
          />
          <label className="flex items-start gap-2.5 rounded-2xl bg-forest-50 border border-forest-700/15 p-3 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnrollUnassigned}
              onChange={(e) => setAutoEnrollUnassigned(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-festive-red"
            />
            <span>
              <strong>Auto-enroll unassigned late joinees</strong>
              {typeof data.unassigned_users_count === "number" && (
                <span className="text-ink-muted">
                  {" "}
                  ({data.unassigned_users_count} currently unassigned)
                </span>
              )}
              <span className="block text-ink-muted mt-0.5">
                Automatically adds registered users who are not yet in any active circle.
              </span>
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setNewCircleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={busy}>
              <Plus className="h-4 w-4" /> Create Circle
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Participants Modal */}
      <Modal
        open={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        title="Bulk Import Participants"
      >
        <form onSubmit={handleBulkImport} className="space-y-4">
          <p className="text-xs text-ink-muted leading-relaxed">
            Paste one participant per line as <strong>Display Name, email</strong> (or just{" "}
            <strong>email</strong>). Existing accounts won&apos;t be overwritten, and all new
            accounts will be enrolled into this circle with the default password below.
          </p>
          <Input
            label="Default Password (min 6 characters)"
            required
            minLength={6}
            value={bulkDefaultPassword}
            onChange={(e) => setBulkDefaultPassword(e.target.value)}
          />
          <Textarea
            label="Participants (one per line)"
            rows={8}
            required
            placeholder={"Vaishak R, vaishak.r@tolaram.com\nDishaa Agarwal, dishaa.agarwal@tolaram.com"}
            value={bulkLines}
            onChange={(e) => setBulkLines(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setBulkImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={busy}>
              <Upload className="h-4 w-4" /> Import Participants
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  Gift,
  KeyRound,
  LogOut,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/format";
import type { GiftPersonality, Profile } from "@/types/domain";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [personality, setPersonality] = useState<GiftPersonality | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setProfile(d.profile);
          setPersonality(d.personality);
          setIsAdmin(Boolean(d.is_admin));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: profile.display_name,
          nickname: profile.nickname,
          bio: profile.bio,
          currency_code: profile.currency_code,
          timezone: profile.timezone,
          privacy_settings: profile.privacy_settings,
        }),
      });
      if (res.ok) {
        setSavedMsg("Profile & privacy settings saved.");
        setTimeout(() => setSavedMsg(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_ALL_CACHES" });
    }
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/");
  };

  const deleteAccount = async () => {
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    const res = await fetch("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setPwErr(d.error || "Could not change password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPwMsg("Password updated successfully!");
  };

  if (loading || !profile) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Avatar name={profile.display_name} src={profile.avatar_url} size="lg" />
          <div>
            <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
              {profile.display_name}
            </h1>
            {personality && (
              <Badge tone="gold" className="mt-1">
                <Sparkles className="h-3 w-3" /> {personality.personality_type}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {isAdmin && (
            <Link href="/admin">
              <Button size="sm" variant="gold">
                <Shield className="h-4 w-4" /> Admin Portal
              </Button>
            </Link>
          )}
          <Button size="sm" variant="outline" onClick={logout}>
            <LogOut className="h-4 w-4" /> Log out
          </Button>
        </div>
      </div>

      {/* Quick Links to Wishlist & Discovery (Participants only — Admin does not participate) */}
      {!isAdmin && (
        <div className="grid grid-cols-2 gap-3">
          <Link href="/discover">
            <Card warm className="p-4 hover:shadow-elevated transition-all">
              <p className="text-xs text-ink-muted">Gift Personality</p>
              <p className="font-serif text-lg font-bold text-ink mt-0.5">
                {personality?.personality_type || "Take Discovery Quiz →"}
              </p>
            </Card>
          </Link>
          <Link href="/wishlist">
            <Card warm className="p-4 hover:shadow-elevated transition-all">
              <p className="text-xs text-ink-muted">Saved Ideas</p>
              <p className="font-serif text-lg font-bold text-ink mt-0.5 flex items-center gap-1.5">
                <Gift className="h-4 w-4 text-forest-600" /> Manage Wishlist →
              </p>
            </Card>
          </Link>
        </div>
      )}

      {/* Profile & Privacy Form */}
      <Card className="p-6">
        <form onSubmit={saveProfile} className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-ink">
            Personal Details & Preferences
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Display name"
              required
              value={profile.display_name}
              onChange={(e) =>
                setProfile({ ...profile, display_name: e.target.value })
              }
            />
            <Input
              label="Nickname"
              value={profile.nickname || ""}
              onChange={(e) =>
                setProfile({ ...profile, nickname: e.target.value || null })
              }
            />
          </div>
          <Textarea
            label="Bio"
            value={profile.bio || ""}
            onChange={(e) =>
              setProfile({ ...profile, bio: e.target.value || null })
            }
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Currency</label>
              <select
                value={profile.currency_code}
                onChange={(e) =>
                  setProfile({ ...profile, currency_code: e.target.value })
                }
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
              label="Timezone"
              value={profile.timezone}
              onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-forest-700/10 space-y-2.5">
            <h3 className="font-semibold text-sm text-ink">Privacy Controls</h3>
            {(
              [
                ["show_avatar_to_circle", "Show my profile picture to circle members"],
                ["show_wishlist_to_santa", "Allow my assigned Secret Santa to view my Santa-visible wishlist"],
                ["allow_leaderboard", "Appear on my circle's playful leaderboard"],
                ["allow_group_reveal_graph", "Include me in group reveal summaries"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-3.5 py-2.5 text-xs cursor-pointer"
              >
                <span className="text-ink">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(profile.privacy_settings[key])}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      privacy_settings: {
                        ...profile.privacy_settings,
                        [key]: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 accent-forest-700"
                />
              </label>
            ))}
          </div>

          {savedMsg && (
            <p className="text-xs text-forest-700 bg-forest-50 rounded-xl p-3 flex items-center gap-1.5 font-medium">
              <Check className="h-4 w-4" /> {savedMsg}
            </p>
          )}

          <Button type="submit" loading={saving}>
            Save Changes
          </Button>
        </form>
      </Card>

      {/* Change Password Card */}
      <Card className="p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-forest-600" /> Change Password
        </h2>
        <form onSubmit={changePassword} className="grid sm:grid-cols-2 gap-4">
          <Input
            label="Current password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="New password (min 6 chars)"
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          {pwErr && (
            <p className="sm:col-span-2 text-xs text-festive-red bg-festive-red/10 p-3 rounded-xl">
              {pwErr}
            </p>
          )}
          {pwMsg && (
            <p className="sm:col-span-2 text-xs text-forest-700 bg-forest-50 p-3 rounded-xl">
              {pwMsg}
            </p>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Data Rights: Export & Account Deletion (NDPA / GDPR) */}
      <Card className="space-y-3 border-festive-red/20">
        <h2 className="font-serif text-xl font-bold text-ink">Your Data & Account</h2>
        <div className="flex flex-wrap gap-3">
          <a href="/api/profile/export" download>
            <Button size="sm" variant="secondary" type="button">
              <Download className="h-4 w-4" /> Export My Data (JSON)
            </Button>
          </a>
          <Button
            size="sm"
            variant="danger"
            type="button"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </div>
      </Card>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Your Likewise Account?"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted leading-relaxed">
            This will permanently delete your wishlist, gift preferences, and notifications,
            anonymise your profile record, and notify organisers of any active circles.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteAccount}>
              Permanently Delete Account
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


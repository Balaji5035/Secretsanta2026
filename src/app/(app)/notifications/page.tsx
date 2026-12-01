"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Sparkles } from "lucide-react";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatDateTimeInTimezone } from "@/lib/utils/format";
import type { NotificationRecord } from "@/types/domain";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setNotifications(d.notifications || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
  };

  const markAllRead = async () => {
    await fetch("/api/notifications/read-all", { method: "POST" });
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
    );
  };

  const requestPush = async () => {
    if (!("Notification" in window)) {
      setPushStatus("Web push isn’t supported in this browser; in-app notifications stay active.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setPushStatus("Browser notifications enabled! We’ll never reveal secrets in notification previews.");
    } else {
      setPushStatus("Browser permission declined—we’ll keep delivering updates right here in-app.");
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            Notifications
          </h1>
          <p className="text-sm text-ink-muted">
            Updates from your circles—never leaking Santa identities.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={requestPush}>
            <Bell className="h-4 w-4" /> Enable Push
          </Button>
          <Button size="sm" variant="secondary" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        </div>
      </div>

      {pushStatus && (
        <p className="text-xs text-forest-700 bg-forest-50 rounded-2xl p-3">{pushStatus}</p>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You’re all caught up"
          description="Draw announcements, anonymous chat alerts, mystery clues, and reveal notifications appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Link
              key={n.id}
              href={n.deep_link || "/home"}
              onClick={() => !n.read_at && markRead(n.id)}
              className="block"
            >
              <Card
                className={`p-4 flex items-start gap-3 hover:shadow-elevated transition-all ${
                  !n.read_at ? "border-festive-gold/60 bg-cream-beige/30" : ""
                }`}
              >
                <div className="h-9 w-9 rounded-xl bg-forest-700/10 text-forest-700 flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    {!n.read_at && <Badge tone="red">New</Badge>}
                  </div>
                  <p className="text-xs text-ink-muted">{n.body}</p>
                  <p className="text-[10px] text-ink-muted">
                    {formatDateTimeInTimezone(n.created_at)}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}


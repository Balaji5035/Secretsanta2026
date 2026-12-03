"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Flag, Shield, Sliders, Tag } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import { formatDateTimeInTimezone } from "@/lib/utils/format";
import type {
  AbuseReport,
  AuditLogEntry,
  FeatureFlag,
  GiftCategory,
} from "@/types/domain";

interface AdminStats {
  totals: {
    registered_users: number;
    suspended_users: number;
    total_events: number;
    active_events: number;
    completed_events: number;
    open_abuse_reports: number;
  };
  feature_flags: FeatureFlag[];
  gift_categories: GiftCategory[];
  abuse_reports: AbuseReport[];
  audit_logs: AuditLogEntry[];
}

export default function AdminPortalPage() {
  const [data, setData] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/statistics", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Administrator access required.");
      setData(json);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFlag = async (flag: FeatureFlag) => {
    await fetch("/api/admin/statistics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "feature_flag",
        feature_key: flag.feature_key,
        enabled: !flag.enabled,
      }),
    });
    await load();
  };

  const toggleCategory = async (cat: GiftCategory) => {
    await fetch("/api/admin/statistics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "category",
        category_id: cat.id,
        active: !cat.active,
      }),
    });
    await load();
  };

  const resolveReport = async (reportId: string, hideContent: boolean) => {
    await fetch(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "RESOLVED", hide_content: hideContent }),
    });
    await load();
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-cream p-8 max-w-5xl mx-auto">
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh bg-cream flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-festive-red mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-ink">Restricted Area</h1>
          <p className="text-sm text-ink-muted">{error}</p>
          <Link href="/home">
            <Button variant="secondary">Return to App</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-cream py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/events/evt-christmas-2026/organiser" className="text-xs font-medium text-forest-700 hover:underline">
              ← Back to Admin Control Center
            </Link>
            <h1 className="font-serif text-3xl font-bold text-forest-700 mt-1 flex items-center gap-2">
              <Shield className="h-7 w-7 text-festive-gold" /> Platform Administration
            </h1>
            <p className="text-xs text-ink-muted">
              Operational telemetry & safety moderation. Private Santa assignments and message contents remain strictly inaccessible.
            </p>
          </div>
          <Badge tone="forest">Backend RBAC Enforced</Badge>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Users", value: data.totals.registered_users },
            { label: "Suspended", value: data.totals.suspended_users },
            { label: "Total Events", value: data.totals.total_events },
            { label: "Active Events", value: data.totals.active_events },
            { label: "Completed", value: data.totals.completed_events },
            { label: "Open Reports", value: data.totals.open_abuse_reports },
          ].map((k) => (
            <Card key={k.label} className="space-y-1">
              <p className="text-[11px] text-ink-muted">{k.label}</p>
              <p className="font-serif text-2xl font-bold text-forest-700">{k.value}</p>
            </Card>
          ))}
        </div>

        {/* Abuse Reports */}
        <Card className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Flag className="h-5 w-5 text-festive-red" /> Reported Content ({data.abuse_reports.length})
          </h2>
          {data.abuse_reports.length === 0 ? (
            <p className="text-sm text-ink-muted">No abuse reports submitted.</p>
          ) : (
            <div className="space-y-2.5">
              {data.abuse_reports.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-cream p-4 border border-forest-700/10 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={r.status === "OPEN" ? "red" : "forest"}>
                        {r.status}
                      </Badge>
                      <span className="text-xs font-semibold text-ink">
                        {r.content_type}
                      </span>
                    </div>
                    <p className="text-sm text-ink">{r.reason}</p>
                    <p className="text-[11px] text-ink-muted">
                      {formatDateTimeInTimezone(r.created_at)}
                    </p>
                  </div>
                  {r.status === "OPEN" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => resolveReport(r.id, true)}
                      >
                        Hide Content & Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => resolveReport(r.id, false)}
                      >
                        Resolve Only
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Feature Flags & Categories */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="space-y-3">
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Sliders className="h-5 w-5 text-forest-600" /> Feature Flags
            </h2>
            <div className="space-y-2">
              {data.feature_flags.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-2xl bg-cream px-3.5 py-2.5 text-sm"
                >
                  <span className="font-mono text-xs text-ink">{f.feature_key}</span>
                  <Button
                    size="sm"
                    variant={f.enabled ? "primary" : "outline"}
                    onClick={() => toggleFlag(f)}
                  >
                    {f.enabled ? "Enabled" : "Disabled"}
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
              <Tag className="h-5 w-5 text-festive-gold" /> Gift Discovery Categories
            </h2>
            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {data.gift_categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl bg-cream px-3.5 py-2 text-xs"
                >
                  <span className="font-medium text-ink">{c.name}</span>
                  <Button
                    size="sm"
                    variant={c.active ? "secondary" : "outline"}
                    onClick={() => toggleCategory(c)}
                  >
                    {c.active ? "Active" : "Inactive"}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Security Audit Log */}
        <Card className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink">
            Security Audit Trail (Latest 50)
          </h2>
          <div className="max-h-72 overflow-y-auto divide-y divide-forest-700/10 text-xs">
            {data.audit_logs.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-forest-700">
                    {log.action}
                  </span>{" "}
                  <span className="text-ink-muted">
                    on {log.resource_type} ({log.resource_id})
                  </span>
                </div>
                <span className="text-ink-muted">
                  {formatDateTimeInTimezone(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}


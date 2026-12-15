import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentProfile,
  jsonError,
  sanitizeProfileForClient,
} from "@/lib/auth/session";
import { appendAuditLog, getDb, saveDb } from "@/lib/db/store";
import { requireAdmin, ServiceError } from "@/lib/services/likewise-service";

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Business Continuity Plan (BCP) Database Backup & Matches Export
 * - format=json: Full snapshot of all circles, users (password hashes redacted), matches, progress, wishlists, clues & audit logs.
 * - format=matches-csv: Excel-ready CSV of all Secret Santa pairings & gift delivery statuses.
 */
export async function GET(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    requireAdmin(profile.id);
    const db = getDb();
    const format = req.nextUrl.searchParams.get("format") || "json";
    const eventIdFilter = req.nextUrl.searchParams.get("eventId");
    const dateStamp = new Date().toISOString().slice(0, 10);

    appendAuditLog({
      actorId: profile.id,
      eventId: eventIdFilter,
      action: "BCP_BACKUP_DOWNLOADED",
      resourceType: "database",
      resourceId: format,
      metadata: { format, event_id: eventIdFilter || "all" },
    });
    await saveDb();

    if (format === "matches-csv") {
      const targetEvents = eventIdFilter
        ? db.events.filter((e) => e.id === eventIdFilter)
        : db.events;

      const lines: string[] = [
        [
          "Circle Name",
          "Circle Status",
          "Draw Version",
          "Secret Santa Name",
          "Secret Santa Username",
          "Assigned Recipient Name",
          "Recipient Username",
          "Opened Mission",
          "Gift Status",
          "Last Progress Update (UTC)",
        ].join(","),
      ];

      for (const ev of targetEvents) {
        const published = db.draw_versions.find(
          (d) => d.event_id === ev.id && d.status === "PUBLISHED"
        );
        if (!published) continue;
        const assignments = db.assignments.filter(
          (a) => a.draw_version_id === published.id
        );
        for (const a of assignments) {
          const santaMem = db.event_members.find((m) => m.id === a.santa_member_id);
          const recMem = db.event_members.find((m) => m.id === a.recipient_member_id);
          const santaP = santaMem
            ? db.profiles.find((p) => p.id === santaMem.user_id)
            : null;
          const recP = recMem
            ? db.profiles.find((p) => p.id === recMem.user_id)
            : null;
          const gp = db.gift_progress.find((g) => g.assignment_id === a.id);

          lines.push(
            [
              csvCell(ev.name),
              csvCell(ev.status),
              csvCell(`v${published.version_number}`),
              csvCell(santaP?.display_name ?? "Participant"),
              csvCell(santaP?.username ?? santaP?.email ?? ""),
              csvCell(recP?.display_name ?? "Participant"),
              csvCell(recP?.username ?? recP?.email ?? ""),
              csvCell(a.first_viewed_at ? "YES" : "NO"),
              csvCell(gp?.status ?? "NOT_STARTED"),
              csvCell(gp?.updated_at ?? a.created_at),
            ].join(",")
          );
        }
      }

      return new NextResponse(lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="tolaram-santa-matches-bcp-${dateStamp}.csv"`,
          "Cache-Control": "no-store, private",
        },
      });
    }

    const sanitizedSnapshot = {
      backup_type: "BCP_FULL_SNAPSHOT",
      exported_at_utc: new Date().toISOString(),
      exported_by: profile.username ?? profile.display_name,
      data: {
        ...db,
        profiles: db.profiles.map((p) => sanitizeProfileForClient(p)),
      },
    };

    return new NextResponse(JSON.stringify(sanitizedSnapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tolaram-santa-db-bcp-${dateStamp}.json"`,
        "Cache-Control": "no-store, private",
      },
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not generate BCP backup.", 500);
  }
}


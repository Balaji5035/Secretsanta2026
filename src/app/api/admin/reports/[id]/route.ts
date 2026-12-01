import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { appendAuditLog, getDb, persistDb } from "@/lib/db/store";
import { requireAdmin, ServiceError } from "@/lib/services/likewise-service";
import type { AbuseReportStatus } from "@/types/domain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    requireAdmin(profile.id);
    const body = await req.json().catch(() => ({}));
    const status = body.status as AbuseReportStatus;
    if (!["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"].includes(status)) {
      return jsonError("Invalid report status.", 400);
    }

    const db = getDb();
    const report = db.abuse_reports.find((r) => r.id === id);
    if (!report) return jsonError("Report not found.", 404);

    report.status = status;
    report.reviewed_by = profile.id;
    if (status === "RESOLVED" || status === "DISMISSED") {
      report.resolved_at = new Date().toISOString();
    }

    // If resolving a reported message with hide_content=true, hide it safely
    if (body.hide_content && report.content_type === "MESSAGE") {
      const msg = db.messages.find((m) => m.id === report.content_reference_id);
      if (msg) msg.moderation_status = "HIDDEN";
    }

    persistDb(db);
    appendAuditLog({
      actorId: profile.id,
      eventId: report.event_id,
      action: "ABUSE_REPORT_UPDATED",
      resourceType: "abuse_reports",
      resourceId: report.id,
      metadata: { status },
    });

    return jsonOk({ report });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not update report.", 500);
  }
}


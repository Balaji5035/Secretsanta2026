import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { appendAuditLog, getDb, newId, persistDb } from "@/lib/db/store";
import { abuseReportSchema } from "@/lib/validation/schemas";
import { sanitizePlainText } from "@/lib/security/sanitize";

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const raw = await req.json().catch(() => null);
  const parsed = abuseReportSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Please specify a reason for your report.", 400);

  const db = getDb();
  const report = {
    id: newId("rep"),
    reported_by: profile.id,
    event_id: parsed.data.event_id ?? null,
    content_type: parsed.data.content_type,
    content_reference_id: parsed.data.content_reference_id,
    reason: sanitizePlainText(parsed.data.reason, 500),
    status: "OPEN" as const,
    reviewed_by: null,
    created_at: new Date().toISOString(),
    resolved_at: null,
  };
  db.abuse_reports.unshift(report);
  persistDb(db);

  appendAuditLog({
    actorId: profile.id,
    eventId: report.event_id,
    action: "ABUSE_REPORT_SUBMITTED",
    resourceType: "abuse_reports",
    resourceId: report.id,
    metadata: { content_type: report.content_type },
  });

  return jsonOk({ report }, 201);
}


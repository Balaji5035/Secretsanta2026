import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, persistDb, appendAuditLog, createNotification } from "@/lib/db/store";
import { requireOrganiser, ServiceError } from "@/lib/services/likewise-service";
import { hasActiveAssignments } from "@/lib/domain/event-lifecycle";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    if (!hasActiveAssignments(event.status)) {
      return jsonError("Cannot start reveal before the Secret Santa draw is completed.", 400);
    }
    if (event.status === "CANCELLED") {
      return jsonError("Cannot reveal a cancelled event.", 400);
    }

    const now = new Date().toISOString();
    event.status = "REVEALED";
    event.updated_at = now;
    persistDb(db);

    const members = db.event_members.filter(
      (m) =>
        m.event_id === id &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
    );
    for (const m of members) {
      createNotification({
        userId: m.user_id,
        eventId: id,
        type: "REVEAL_STARTING",
        title: `Grand Reveal is OPEN for ${event.name}!`,
        body: "Tap to unwrap your digital gift box and meet your Secret Santa!",
        deepLink: `/events/${id}/reveal`,
      });
    }

    appendAuditLog({
      actorId: profile.id,
      eventId: id,
      action: "REVEAL_STARTED",
      resourceType: "events",
      resourceId: id,
    });

    return jsonOk({ started: true, event_status: event.status });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not start reveal.", 500);
  }
}


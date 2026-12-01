import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  awardPointsIdempotent,
  createNotification,
  getDb,
  newId,
  persistDb,
} from "@/lib/db/store";
import { appreciationSchema } from "@/lib/validation/schemas";
import { requireMember, ServiceError } from "@/lib/services/likewise-service";
import { isRevealAuthorisedNow } from "@/lib/domain/event-lifecycle";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { POINTS_CATALOG } from "@/lib/domain/points";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = appreciationSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Please write a short appreciation note.", 400);

  try {
    const member = requireMember(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);
    if (!isRevealAuthorisedNow(event).authorised) {
      return jsonError("Appreciation messages unlock once Grand Reveal opens.", 403);
    }

    const published = db.draw_versions.find(
      (d) => d.event_id === id && d.status === "PUBLISHED"
    );
    const assignment = published
      ? db.assignments.find(
          (a) => a.draw_version_id === published.id && a.recipient_member_id === member.id
        )
      : null;
    if (!assignment) return jsonError("No Santa assignment found.", 404);

    const santaMember = db.event_members.find(
      (m) => m.id === assignment.santa_member_id
    );
    if (!santaMember) return jsonError("Santa member not found.", 404);

    const record = {
      id: newId("appr"),
      event_id: id,
      sender_member_id: member.id,
      recipient_member_id: santaMember.id,
      message: sanitizePlainText(parsed.data.message, 800),
      visibility: parsed.data.visibility,
      created_at: new Date().toISOString(),
    };
    db.appreciation_messages.push(record);
    persistDb(db);

    awardPointsIdempotent({
      eventId: id,
      participantMemberId: member.id,
      activityType: "SUBMIT_APPRECIATION",
      referenceId: assignment.id,
      points: POINTS_CATALOG.SUBMIT_APPRECIATION.points,
    });

    createNotification({
      userId: santaMember.user_id,
      eventId: id,
      type: "APPRECIATION_RECEIVED",
      title: `${profile.display_name} thanked you!`,
      body: "Open your circle memories to read your appreciation note.",
      deepLink: `/events/${id}/memories`,
    });

    return jsonOk({ appreciation: record }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not send appreciation.", 500);
  }
}


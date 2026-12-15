import { NextRequest } from "next/server";
import { getCurrentProfile, isUserPlatformAdmin, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, saveDb } from "@/lib/db/store";
import { createEventSchema } from "@/lib/validation/schemas";
import { createEventService, ServiceError } from "@/lib/services/likewise-service";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const memberships = db.event_members.filter(
    (m) =>
      m.user_id === profile.id &&
      (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
  );

  const events = memberships
    .map((m) => {
      const event = db.events.find((e) => e.id === m.event_id);
      if (!event) return null;
      const memberCount = db.event_members.filter(
        (em) =>
          em.event_id === event.id &&
          (em.membership_status === "CONFIRMED" || em.membership_status === "JOINED")
      ).length;

      // Count unread anonymous messages in this event for the user
      const myConvIds = new Set(
        db.conversation_members
          .filter((cm) => cm.event_member_id === m.id)
          .map((cm) => cm.conversation_id)
      );
      const activeConvIds = new Set(
        db.conversations
          .filter(
            (c) =>
              c.event_id === event.id &&
              c.status === "ACTIVE" &&
              myConvIds.has(c.id)
          )
          .map((c) => c.id)
      );
      const unreadMessages = db.messages.filter(
        (msg) =>
          activeConvIds.has(msg.conversation_id) &&
          msg.sender_member_id !== m.id &&
          !msg.deleted_at &&
          !db.message_read_receipts.some(
            (rr) => rr.message_id === msg.id && rr.event_member_id === m.id
          )
      ).length;

      return {
        ...event,
        my_role: m.role,
        my_member_id: m.id,
        participant_count: memberCount,
        unread_messages: unreadMessages,
      };
    })
    .filter(Boolean);

  return jsonOk({ events, server_now: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  if (!isUserPlatformAdmin(profile.id)) {
    return jsonError(
      "Only the Christmas Secret Santa Admin can create new exchanges.",
      403
    );
  }

  const raw = await req.json().catch(() => null);
  const parsed = createEventSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Please check your event details.", 400, {
      issues: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const created = createEventService(profile, {
      ...parsed.data,
      auto_enroll_unassigned: Boolean(raw?.auto_enroll_unassigned),
    });
    await saveDb();
    return jsonOk(created, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not create event.", 500);
  }
}


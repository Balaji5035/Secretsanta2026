import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { createNotification, getDb, newId, persistDb } from "@/lib/db/store";
import { announcementSchema } from "@/lib/validation/schemas";
import { requireOrganiser, ServiceError } from "@/lib/services/likewise-service";
import { sanitizePlainText } from "@/lib/security/sanitize";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = announcementSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Invalid announcement.", 400);

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    const announcement = {
      id: newId("ann"),
      event_id: id,
      created_by: profile.id,
      title: sanitizePlainText(parsed.data.title, 140),
      body: sanitizePlainText(parsed.data.body, 1200),
      created_at: new Date().toISOString(),
    };
    db.event_announcements.unshift(announcement);
    persistDb(db);

    const members = db.event_members.filter(
      (m) => m.event_id === id && m.membership_status === "CONFIRMED"
    );
    for (const m of members) {
      if (m.user_id === profile.id) continue;
      createNotification({
        userId: m.user_id,
        eventId: id,
        type: "EVENT_ANNOUNCEMENT",
        title: `${event.name}: ${announcement.title}`,
        body: announcement.body.slice(0, 140),
        deepLink: `/events/${id}`,
      });
    }

    return jsonOk({ announcement }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not post announcement.", 500);
  }
}


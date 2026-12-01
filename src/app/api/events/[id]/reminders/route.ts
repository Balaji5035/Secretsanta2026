import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { createNotification, getDb } from "@/lib/db/store";
import { requireOrganiser, ServiceError } from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind || "GIFT_PREPARATION");

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    const members = db.event_members.filter(
      (m) => m.event_id === id && m.membership_status === "CONFIRMED"
    );

    let sent = 0;
    for (const m of members) {
      if (kind === "DISCOVERY" && m.discovery_completed) continue;
      createNotification({
        userId: m.user_id,
        eventId: id,
        type: kind === "DISCOVERY" ? "DISCOVERY_REMINDER" : "GIFT_REMINDER",
        title:
          kind === "DISCOVERY"
            ? `Finish your gift vibe for ${event.name}`
            : `Friendly gift check-in for ${event.name}`,
        body:
          kind === "DISCOVERY"
            ? "Swipe a few discovery cards so your Secret Santa knows what you love!"
            : "Update your gift preparation progress so your organiser knows the circle is ready.",
        deepLink: kind === "DISCOVERY" ? "/discover" : `/events/${id}/mission`,
      });
      sent++;
    }

    return jsonOk({ sent_count: sent });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not send reminders.", 500);
  }
}


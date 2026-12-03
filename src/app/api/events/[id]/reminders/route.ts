import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { createNotification, getDb, saveDb } from "@/lib/db/store";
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
  const targetUserId = typeof body.target_user_id === "string" ? body.target_user_id : null;

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    // Targeted Admin nudge to a specific Santa who hasn't prepared/delivered their gift
    if (targetUserId) {
      createNotification({
        userId: targetUserId,
        eventId: id,
        type: "GIFT_REMINDER",
        title: `Friendly Santa Nudge — ${event.name} 🎅`,
        body: "Admin checked in! Please prepare your Secret Santa gift and update your gift progress tracker so nobody misses out on Christmas.",
        deepLink: `/events/${id}/mission`,
      });
      await saveDb();
      return jsonOk({ sent_count: 1 });
    }

    const members = db.event_members.filter(
      (m) =>
        m.event_id === id &&
        m.membership_status === "CONFIRMED" &&
        (!event.configuration.exclude_organiser_from_draw || m.role !== "ORGANISER")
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
            ? "Swipe a few gift cards so your Secret Santa knows what you love!"
            : "Update your gift preparation progress so Admin knows every gift is on track.",
        deepLink: kind === "DISCOVERY" ? "/discover" : `/events/${id}/mission`,
      });
      sent++;
    }

    await saveDb();
    return jsonOk({ sent_count: sent });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not send reminders.", 500);
  }
}

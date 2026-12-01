import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { requireMember, ServiceError } from "@/lib/services/likewise-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const myMember = requireMember(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);
    if (!event.configuration.leaderboard) {
      return jsonOk({ enabled: false, entries: [] });
    }

    const members = db.event_members.filter(
      (m) =>
        m.event_id === id &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
    );

    const entries = members
      .map((m) => {
        const p = db.profiles.find((pr) => pr.id === m.user_id);
        if (p && p.privacy_settings.allow_leaderboard === false && m.id !== myMember.id) {
          return null;
        }
        const totalPoints = db.points_ledger
          .filter((l) => l.event_id === id && l.participant_member_id === m.id)
          .reduce((sum, l) => sum + l.points, 0);
        return {
          member_id: m.id,
          display_name: p?.display_name ?? "Participant",
          avatar_url: p?.privacy_settings.show_avatar_to_circle ? p.avatar_url : null,
          points: totalPoints,
          is_me: m.id === myMember.id,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.points - a.points);

    return jsonOk({ enabled: true, entries });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load leaderboard.", 500);
  }
}


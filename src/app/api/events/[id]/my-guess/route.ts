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
    const member = requireMember(id, profile.id);
    const db = getDb();

    const guess =
      db.santa_guesses.find(
        (g) => g.event_id === id && g.participant_member_id === member.id
      ) ?? null;

    // Eligible candidates = all active circle members EXCEPT self
    const candidates = db.event_members
      .filter(
        (m) =>
          m.event_id === id &&
          m.id !== member.id &&
          (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
      )
      .map((m) => {
        const p = db.profiles.find((pr) => pr.id === m.user_id);
        return {
          member_id: m.id,
          display_name: p?.display_name ?? "Participant",
          nickname: p?.nickname ?? null,
          avatar_url: p?.privacy_settings.show_avatar_to_circle ? p.avatar_url : null,
        };
      });

    return jsonOk({
      guess: guess
        ? {
            id: guess.id,
            guessed_member_id: guess.guessed_member_id,
            confidence_score: guess.confidence_score,
            locked_at: guess.locked_at,
            updated_at: guess.updated_at,
          }
        : null,
      candidates,
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load mystery guess.", 500);
  }
}


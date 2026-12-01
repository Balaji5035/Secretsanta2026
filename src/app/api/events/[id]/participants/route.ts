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
    const participants = db.event_members
      .filter(
        (m) =>
          m.event_id === id &&
          (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
      )
      .map((m) => {
        const p = db.profiles.find((pr) => pr.id === m.user_id);
        return {
          member_id: m.id,
          display_name: p?.display_name ?? "Participant",
          nickname: p?.nickname ?? null,
          avatar_url: p?.privacy_settings.show_avatar_to_circle ? p.avatar_url : null,
          role: m.role,
          membership_status: m.membership_status,
          discovery_completed: m.discovery_completed,
          is_me: m.id === myMember.id,
        };
      });

    return jsonOk({ participants });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load participants.", 500);
  }
}


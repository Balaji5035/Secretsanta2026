import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { awardPointsIdempotent, getDb, newId, persistDb } from "@/lib/db/store";
import { challengeCompletionSchema } from "@/lib/validation/schemas";
import { requireMember, ServiceError } from "@/lib/services/likewise-service";
import { sanitizePlainText } from "@/lib/security/sanitize";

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
    const nowMs = Date.now();

    const challenges = db.challenges
      .filter((c) => c.event_id === id)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((c) => {
        const myCompletion = db.challenge_completions.find(
          (cc) => cc.challenge_id === c.id && cc.participant_member_id === member.id
        );
        const completionsCount = db.challenge_completions.filter(
          (cc) => cc.challenge_id === c.id
        ).length;
        const unlocked =
          c.status === "ACTIVE" || new Date(c.starts_at).getTime() <= nowMs;
        return {
          ...c,
          unlocked,
          completed: Boolean(myCompletion),
          my_response: myCompletion?.response ?? null,
          completions_count: completionsCount,
        };
      });

    return jsonOk({ challenges });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load challenges.", 500);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const challengeId = typeof raw?.challenge_id === "string" ? raw.challenge_id : "";
  const parsed = challengeCompletionSchema.safeParse(raw);
  if (!challengeId || !parsed.success) {
    return jsonError("Invalid challenge submission.", 400);
  }

  try {
    const member = requireMember(id, profile.id);
    const db = getDb();
    const challenge = db.challenges.find(
      (c) => c.id === challengeId && c.event_id === id
    );
    if (!challenge) return jsonError("Challenge not found.", 404);

    const existing = db.challenge_completions.find(
      (cc) =>
        cc.challenge_id === challenge.id && cc.participant_member_id === member.id
    );
    if (existing) {
      return jsonError("You have already completed this daily challenge.", 409);
    }

    const completion = {
      id: newId("cc"),
      challenge_id: challenge.id,
      participant_member_id: member.id,
      response: sanitizePlainText(parsed.data.response, 500),
      completion_status: "COMPLETED",
      completed_at: new Date().toISOString(),
    };
    db.challenge_completions.push(completion);
    persistDb(db);

    awardPointsIdempotent({
      eventId: id,
      participantMemberId: member.id,
      activityType: "COMPLETE_DAILY_CHALLENGE",
      referenceId: challenge.id,
      points: challenge.points,
    });

    return jsonOk({ completion, points_awarded: challenge.points }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not complete challenge.", 500);
  }
}


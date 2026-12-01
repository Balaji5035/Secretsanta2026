import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { requireMember, ServiceError } from "@/lib/services/likewise-service";
import { isRevealAuthorisedNow } from "@/lib/domain/event-lifecycle";

/** Christmas Wrapped Personalised Summary (BRD FR-020) — excludes other users' private identities for safe sharing */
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
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    const personality =
      db.gift_personalities
        .filter((gp) => gp.user_id === profile.id)
        .sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] ?? null;

    const eventChallengeIds = new Set(
      db.challenges.filter((c) => c.event_id === id).map((c) => c.id)
    );
    const completedChallenges = db.challenge_completions.filter(
      (cc) =>
        eventChallengeIds.has(cc.challenge_id) &&
        cc.participant_member_id === member.id
    ).length;

    const pointsEntries = db.points_ledger.filter(
      (p) => p.event_id === id && p.participant_member_id === member.id
    );
    const totalPoints = pointsEntries.reduce((sum, p) => sum + p.points, 0);

    const revealAuthorised = isRevealAuthorisedNow(event).authorised;
    let guessedCorrectly: boolean | null = null;
    if (revealAuthorised) {
      const published = db.draw_versions.find(
        (d) => d.event_id === id && d.status === "PUBLISHED"
      );
      const asgn = published
        ? db.assignments.find(
            (a) =>
              a.draw_version_id === published.id &&
              a.recipient_member_id === member.id
          )
        : null;
      const guess = db.santa_guesses.find(
        (g) => g.event_id === id && g.participant_member_id === member.id
      );
      if (asgn && guess) {
        guessedCorrectly = guess.guessed_member_id === asgn.santa_member_id;
      }
    }

    const appreciationReceived = db.appreciation_messages.filter(
      (a) => a.event_id === id && a.recipient_member_id === member.id
    ).length;

    const myConvIds = new Set(
      db.conversation_members
        .filter((cm) => cm.event_member_id === member.id)
        .map((cm) => cm.conversation_id)
    );
    const messagesSent = db.messages.filter(
      (m) => myConvIds.has(m.conversation_id) && m.sender_member_id === member.id
    ).length;

    return jsonOk({
      event_name: event.name,
      display_name: profile.display_name,
      gift_personality: personality?.personality_type ?? "Thoughtful Giver",
      personality_summary:
        personality?.preference_summary ??
        "Brought warmth and curiosity to this Secretly Yours circle.",
      completed_challenges: completedChallenges,
      total_points: totalPoints,
      messages_sent: messagesSent,
      guessed_santa_correctly: guessedCorrectly,
      appreciation_received_count: appreciationReceived,
      shareable_text: `My Likewise — Secretly Yours 2026 Wrapped: I'm "${
        personality?.personality_type ?? "Thoughtful Giver"
      }", earned ${totalPoints} festive points, and completed ${completedChallenges} challenges! Less guessing. More gifting.`,
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not build Christmas Wrapped.", 500);
  }
}


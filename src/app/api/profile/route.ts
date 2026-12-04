import { NextRequest } from "next/server";
import {
  getCurrentProfile,
  isUserPlatformAdmin,
  jsonError,
  jsonOk,
  sanitizeProfileForClient,
} from "@/lib/auth/session";
import { awardPointsIdempotent, getDb, saveDb } from "@/lib/db/store";
import { profileUpdateSchema } from "@/lib/validation/schemas";
import { sanitizePlainText, validateSafeExternalUrl } from "@/lib/security/sanitize";
import { POINTS_CATALOG } from "@/lib/domain/points";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const personality =
    db.gift_personalities
      .filter((gp) => gp.user_id === profile.id)
      .sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] ?? null;

  const memberships = db.event_members.filter(
    (m) =>
      m.user_id === profile.id &&
      (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
  );
  const events = memberships
    .map((m) => {
      const ev = db.events.find((e) => e.id === m.event_id);
      return ev ? { id: ev.id, name: ev.name, status: ev.status, role: m.role } : null;
    })
    .filter(Boolean);

  return jsonOk({
    profile: sanitizeProfileForClient(profile),
    personality,
    events,
    is_admin: isUserPlatformAdmin(profile.id),
  });
}

export async function PATCH(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const raw = await req.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Invalid profile update payload.", 400, {
      issues: parsed.error.flatten().fieldErrors,
    });
  }

  const db = getDb();
  const target = db.profiles.find((p) => p.id === profile.id);
  if (!target) return jsonError("Profile not found.", 404);

  const d = parsed.data;
  if (d.display_name !== undefined) {
    target.display_name = sanitizePlainText(d.display_name, 80);
  }
  if (d.nickname !== undefined) {
    target.nickname = d.nickname ? sanitizePlainText(d.nickname, 40) : null;
  }
  if (d.bio !== undefined) {
    target.bio = d.bio ? sanitizePlainText(d.bio, 300) : null;
  }
  if (d.avatar_url !== undefined) {
    try {
      target.avatar_url = validateSafeExternalUrl(d.avatar_url);
    } catch (e) {
      return jsonError((e as Error).message, 400);
    }
  }
  if (d.country_code !== undefined) target.country_code = d.country_code;
  if (d.currency_code !== undefined) target.currency_code = d.currency_code;
  if (d.timezone !== undefined) target.timezone = d.timezone;
  if (d.privacy_settings) {
    target.privacy_settings = {
      ...target.privacy_settings,
      ...d.privacy_settings,
    };
  }
  if (d.onboarding_completed !== undefined) {
    target.onboarding_completed = d.onboarding_completed;
  }
  target.updated_at = new Date().toISOString();

  if (target.onboarding_completed) {
    for (const mem of db.event_members) {
      if (mem.user_id === target.id && mem.membership_status === "CONFIRMED") {
        awardPointsIdempotent({
          eventId: mem.event_id,
          participantMemberId: mem.id,
          activityType: "COMPLETE_PROFILE",
          referenceId: "profile",
          points: POINTS_CATALOG.COMPLETE_PROFILE.points,
        });
      }
    }
  }
  await saveDb();

  return jsonOk({ profile: sanitizeProfileForClient(target) });
}


import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { computeGiftPersonality } from "@/lib/domain/personality";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const userPrefs = db.user_preferences.filter((p) => p.user_id === profile.id);
  const computed = computeGiftPersonality(
    userPrefs,
    db.discovery_cards,
    db.gift_categories
  );
  return jsonOk({ personality: computed, rated_count: userPrefs.length });
}


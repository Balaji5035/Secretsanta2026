import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { computeGiftPersonality } from "@/lib/domain/personality";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const categories = db.gift_categories
    .filter((c) => c.active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const userPrefs = db.user_preferences.filter((p) => p.user_id === profile.id);
  const prefMap = new Map(userPrefs.map((p) => [p.discovery_card_id, p]));

  const cards = db.discovery_cards
    .filter((card) => card.active && catMap.has(card.category_id))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((card) => {
      const cat = catMap.get(card.category_id)!;
      const pref = prefMap.get(card.id);
      return {
        ...card,
        category_name: cat.name,
        category_icon: cat.icon,
        current_preference: pref?.preference_strength ?? null,
      };
    });

  const personality = computeGiftPersonality(
    userPrefs,
    db.discovery_cards,
    db.gift_categories
  );

  return jsonOk({
    cards,
    categories,
    rated_count: userPrefs.length,
    total_count: cards.length,
    personality,
  });
}


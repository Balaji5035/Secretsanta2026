import type {
  DiscoveryCard,
  GiftCategory,
  GiftConstraint,
  PreferenceStrength,
  UserPreference,
} from "@/types/domain";
import { formatBudgetRange } from "@/lib/utils/format";

// ============================================================================
// Gift Personality Engine & "Your Secret Mission" Brief Generator
// Derived strictly from user-provided preferences (no sensitive attributes).
// ============================================================================

export interface PersonalityArchetype {
  type: string;
  tagline: string;
  traits: string[];
  categoryKeywords: string[];
}

export const PERSONALITY_ARCHETYPES: PersonalityArchetype[] = [
  {
    type: "The Tech Enthusiast",
    tagline: "Loves smart upgrades, sleek accessories, and clever everyday gear.",
    traits: ["Practical", "Detail-oriented", "Modern"],
    categoryKeywords: ["Technology", "Gaming", "Music"],
  },
  {
    type: "The Cozy Collector",
    tagline: "Finds joy in warm rituals, home comfort, great books, and meaningful keepsakes.",
    traits: ["Warm", "Thoughtful", "Comfort-first"],
    categoryKeywords: ["Home", "Coffee", "Books", "Plants", "Collectibles"],
  },
  {
    type: "The Explorer",
    tagline: "Always planning the next trip, outdoor escape, or photo-worthy adventure.",
    traits: ["Curious", "Active", "Spontaneous"],
    categoryKeywords: ["Travel", "Photography", "Sports"],
  },
  {
    type: "The Creative Soul",
    tagline: "Drawn to expressive design, tactile stationery, art, and indie craftsmanship.",
    traits: ["Expressive", "Artistic", "Original"],
    categoryKeywords: ["Art", "Stationery", "Music", "Photography"],
  },
  {
    type: "The Minimalist",
    tagline: "Values timeless style, uncluttered design, and fewer, better everyday essentials.",
    traits: ["Refined", "Intentional", "Timeless"],
    categoryKeywords: ["Fashion", "Stationery", "Home", "Technology"],
  },
  {
    type: "The Wellness Seeker",
    tagline: "Prioritises calm rituals, movement, botanicals, and mindful self-care.",
    traits: ["Balanced", "Mindful", "Restorative"],
    categoryKeywords: ["Personal Care", "Sports", "Plants", "Fragrances"],
  },
  {
    type: "The Foodie",
    tagline: "Appreciates craft flavours, specialty brews, gourmet snacks, and culinary delights.",
    traits: ["Sensory", "Social", "Flavour-driven"],
    categoryKeywords: ["Food", "Coffee", "Experiences"],
  },
  {
    type: "The Experience Lover",
    tagline: "Treasures shared memories, workshops, concerts, and stories over clutter.",
    traits: ["Memorable", "Social", "Adventurous"],
    categoryKeywords: ["Experiences", "Travel", "Music", "Food"],
  },
];

const STRENGTH_WEIGHT: Record<PreferenceStrength, number> = {
  LOVE: 3,
  LIKE: 1,
  SKIP: 0,
  NOT_FOR_ME: -2,
};

export interface ComputedPersonality {
  personalityType: string;
  tagline: string;
  preferenceSummary: string;
  topCategories: string[];
  likedCount: number;
}

export function computeGiftPersonality(
  preferences: UserPreference[],
  cards: DiscoveryCard[],
  categories: GiftCategory[]
): ComputedPersonality {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const categoryScores = new Map<string, number>();
  let likedCount = 0;

  for (const pref of preferences) {
    const card = cardById.get(pref.discovery_card_id);
    if (!card) continue;
    const cat = catById.get(card.category_id);
    if (!cat) continue;
    const weight = STRENGTH_WEIGHT[pref.preference_strength] ?? 0;
    if (weight > 0) likedCount++;
    categoryScores.set(cat.name, (categoryScores.get(cat.name) ?? 0) + weight);
  }

  const rankedCategories = Array.from(categoryScores.entries())
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);

  const topCategories = rankedCategories.slice(0, 4).map(([name]) => name);

  let bestArchetype = PERSONALITY_ARCHETYPES[1]; // Default: The Cozy Collector
  let bestScore = -Infinity;

  for (const archetype of PERSONALITY_ARCHETYPES) {
    let score = 0;
    for (const [catName, catScore] of categoryScores.entries()) {
      if (
        archetype.categoryKeywords.some((kw) =>
          catName.toLowerCase().includes(kw.toLowerCase())
        )
      ) {
        score += catScore;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestArchetype = archetype;
    }
  }

  const summary =
    topCategories.length > 0
      ? `${bestArchetype.tagline} Top vibes: ${topCategories.slice(0, 3).join(", ")}.`
      : "Complete a few more discovery cards to reveal your full gifting personality.";

  return {
    personalityType: bestArchetype.type,
    tagline: bestArchetype.tagline,
    preferenceSummary: summary,
    topCategories,
    likedCount,
  };
}

export function buildSecretMissionBrief(params: {
  recipientName: string;
  topInterests: string[];
  personalityType?: string | null;
  avoidItems: GiftConstraint[];
  minBudget: number;
  maxBudget: number;
  currencyCode: string;
}): string {
  const budgetText = formatBudgetRange(
    params.minBudget,
    params.maxBudget,
    params.currencyCode
  );
  const interests =
    params.topInterests.length > 0
      ? params.topInterests.slice(0, 3).join(", ")
      : "thoughtful surprise gifts";

  const avoidList = params.avoidItems
    .filter((c) => c.constraint_type === "DO_NOT_WANT")
    .map((c) => c.description.toLowerCase());

  const avoidClause =
    avoidList.length > 0
      ? ` They have asked to avoid ${avoidList.slice(0, 2).join(" and ")}.`
      : "";

  const personalityClause = params.personalityType
    ? ` Their vibe is "${params.personalityType}".`
    : "";

  return `${params.recipientName} loves ${interests}.${personalityClause}${avoidClause} Your circle gift budget is ${budgetText}.`;
}


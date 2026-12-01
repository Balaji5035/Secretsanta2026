import type {
  DiscoveryCard,
  GiftCategory,
  GiftConstraint,
  GiftRecommendation,
  UserPreference,
  WishlistItem,
} from "@/types/domain";
import { formatBudgetRange } from "@/lib/utils/format";

// ============================================================================
// Rule-Based Gift Recommendation Engine (BRD FR-010)
// - Deterministic, zero external AI API cost for MVP
// - Never fabricates merchant listings, prices, or stock availability
// - Respects recipient's authorised preferences, budget, wishlist & exclusions
// - Exposes a clean RecommendationProvider interface for future AI/merchant APIs
// ============================================================================

export interface RecommendationInput {
  preferences: UserPreference[];
  cards: DiscoveryCard[];
  categories: GiftCategory[];
  wishlist: WishlistItem[];
  constraints: GiftConstraint[];
  personalityType?: string | null;
  minBudget: number;
  maxBudget: number;
  currencyCode: string;
}

export interface RecommendationProvider {
  name: string;
  generate(input: RecommendationInput): GiftRecommendation[];
}

interface IdeaTemplate {
  categoryMatch: string;
  ideas: Array<{
    idea: string;
    tier: "low" | "mid" | "high";
    reason: string;
  }>;
}

const CURATED_IDEA_BANK: IdeaTemplate[] = [
  {
    categoryMatch: "Coffee & Tea",
    ideas: [
      {
        idea: "Specialty single-origin coffee tasting flight or loose-leaf matcha sampler",
        tier: "low",
        reason: "Matches their love for artisan coffee and cosy daily rituals",
      },
      {
        idea: "Double-walled insulated thermal travel tumbler + craft roast beans",
        tier: "mid",
        reason: "Practical everyday companion aligned with their coffee & tea vibe",
      },
      {
        idea: "Glass pour-over coffee brewer set with ceramic dripper",
        tier: "high",
        reason: "Elevates their home brewing ritual within your circle budget",
      },
    ],
  },
  {
    categoryMatch: "Books & Reading",
    ideas: [
      {
        idea: "Curated hardcover edition + brass bookmark & reading light",
        tier: "low",
        reason: "Thoughtful reading bundle tailored to a book lover",
      },
      {
        idea: "Independent bookstore gift card paired with a handwritten reading note",
        tier: "mid",
        reason: "Guarantees they pick a title they do not already own",
      },
    ],
  },
  {
    categoryMatch: "Technology & Gadgets",
    ideas: [
      {
        idea: "Compact tech pouch & braided multi-device charging organiser",
        tier: "low",
        reason: "Clean everyday upgrade for a minimalist tech fan",
      },
      {
        idea: "Magnetic wireless desk charger or portable power bank",
        tier: "mid",
        reason: "High-utility gadget that fits most work and travel setups",
      },
      {
        idea: "Smart desk ambient light bar or compact wireless mechanical numpad",
        tier: "high",
        reason: "Memorable workspace upgrade for a tech enthusiast",
      },
    ],
  },
  {
    categoryMatch: "Home & Decor",
    ideas: [
      {
        idea: "Handcrafted stoneware ceramic mug duo or woven coasters",
        tier: "low",
        reason: "Adds tactile warmth to their everyday space",
      },
      {
        idea: "Textured waffle throw blanket or minimalist sculptural table lamp",
        tier: "mid",
        reason: "Creates an inviting cosy atmosphere they gravitate toward",
      },
    ],
  },
  {
    categoryMatch: "Travel & Adventure",
    ideas: [
      {
        idea: "Compression packing cube set + durable luggage tag",
        tier: "low",
        reason: "Makes every weekend trip smoother and more organised",
      },
      {
        idea: "Refillable travel journal + leather passport & cable folio",
        tier: "mid",
        reason: "Ideal keepsake for someone who loves exploring new places",
      },
    ],
  },
  {
    categoryMatch: "Food & Chocolates",
    ideas: [
      {
        idea: "Artisanal dark chocolate tasting box & gourmet spice blend",
        tier: "low",
        reason: "Crowd-pleasing gourmet treat for a curious foodie",
      },
      {
        idea: "Curated local tasting hamper with honey, nuts, and craft snacks",
        tier: "mid",
        reason: "Festive edible gift that celebrates craft flavours",
      },
    ],
  },
  {
    categoryMatch: "Art & Creativity",
    ideas: [
      {
        idea: "Heavyweight lay-flat sketchbook with fine-liner pen set",
        tier: "low",
        reason: "Inspires daily sketching and creative note-taking",
      },
      {
        idea: "Air-dry clay pottery kit or beginner watercolour studio set",
        tier: "mid",
        reason: "Hands-on creative project they can enjoy over the holidays",
      },
    ],
  },
  {
    categoryMatch: "Stationery",
    ideas: [
      {
        idea: "Linen dot-grid journal paired with a weighted metal rollerball pen",
        tier: "low",
        reason: "Refined desk staple for lovers of tactile stationery",
      },
      {
        idea: "Personalised leather notebook cover and desk catch-all tray",
        tier: "mid",
        reason: "Timeless everyday gift with a personal touch",
      },
    ],
  },
  {
    categoryMatch: "Personal Care & Wellness",
    ideas: [
      {
        idea: "Silk sleep eye mask + calming botanical hand cream set",
        tier: "low",
        reason: "Encourages restful evening self-care rituals",
      },
      {
        idea: "Spa-inspired bath soak & waffle cotton wellness bundle",
        tier: "mid",
        reason: "Restorative gift aligned with their wellness preferences",
      },
    ],
  },
  {
    categoryMatch: "Experiences",
    ideas: [
      {
        idea: "Cinema, coffee tasting, or local museum pass for two",
        tier: "mid",
        reason: "Matches their preference for lasting memories over clutter",
      },
      {
        idea: "Creative workshop voucher (pottery, cooking, or photography)",
        tier: "high",
        reason: "Unforgettable hands-on experience tailored to their vibe",
      },
    ],
  },
  {
    categoryMatch: "Sports & Fitness",
    ideas: [
      {
        idea: "Insulated stainless steel hydration bottle + recovery massage ball",
        tier: "low",
        reason: "Practical active companion they will use every week",
      },
      {
        idea: "Compact resistance band kit & quick-dry gym towel",
        tier: "mid",
        reason: "Great fit for home, gym, or travel workouts",
      },
    ],
  },
  {
    categoryMatch: "Gaming",
    ideas: [
      {
        idea: "Oversized stitched desk mat + sleek controller stand",
        tier: "low",
        reason: "Upgrades their gaming setup cleanly without guessing titles",
      },
      {
        idea: "Strategy tabletop board game for game nights with friends",
        tier: "mid",
        reason: "Brings social play into the holiday season",
      },
    ],
  },
  {
    categoryMatch: "Plants & Botanicals",
    ideas: [
      {
        idea: "Easy-care potted indoor plant in a stoneware planter",
        tier: "low",
        reason: "Brings lasting greenery to their home or desk",
      },
      {
        idea: "Windowsill culinary herb-growing kit with self-watering pot",
        tier: "mid",
        reason: "Combines botanical charm with everyday usefulness",
      },
    ],
  },
  {
    categoryMatch: "Fashion & Accessories",
    ideas: [
      {
        idea: "Heavyweight canvas tote or minimalist ribbed knit scarf",
        tier: "low",
        reason: "Versatile style staple that avoids tricky sizing",
      },
    ],
  },
  {
    categoryMatch: "Music & Audio",
    ideas: [
      {
        idea: "Compact portable Bluetooth speaker or vinyl record display stand",
        tier: "mid",
        reason: "Celebrates their love of music and tactile sound",
      },
    ],
  },
  {
    categoryMatch: "Photography",
    ideas: [
      {
        idea: "Woven camera strap or linen coffee-table photo album",
        tier: "mid",
        reason: "Thoughtful creative gift for capturing and keeping moments",
      },
    ],
  },
];

export const ruleBasedRecommendationProvider: RecommendationProvider = {
  name: "rule_based_v1",

  generate(input: RecommendationInput): GiftRecommendation[] {
    const recommendations: GiftRecommendation[] = [];
    const budgetRange = formatBudgetRange(
      input.minBudget,
      input.maxBudget,
      input.currencyCode
    );

    const avoidTerms = input.constraints
      .filter((c) => c.constraint_type === "DO_NOT_WANT" || c.constraint_type === "ALREADY_OWN")
      .map((c) => c.description.toLowerCase());

    const violatesAvoid = (text: string): boolean => {
      const lower = text.toLowerCase();
      return avoidTerms.some((term) => {
        const words = term.split(/\s+/).filter((w) => w.length >= 4);
        return words.some((w) => lower.includes(w));
      });
    };

    // 1. Prioritise authorised wishlist items that fit within or close to budget
    for (const item of input.wishlist.slice(0, 3)) {
      const withinBudget =
        item.estimated_price == null ||
        input.maxBudget === 0 ||
        item.estimated_price <= input.maxBudget * 1.15;

      if (withinBudget && !violatesAvoid(item.item_name)) {
        recommendations.push({
          id: `wish-${item.id}`,
          idea: item.item_name,
          category: "From Their Wishlist",
          estimated_budget_range:
            item.estimated_price != null
              ? formatBudgetRange(
                  item.estimated_price,
                  item.estimated_price,
                  item.currency_code
                )
              : budgetRange,
          reason:
            item.notes ||
            "Directly requested on their Santa-visible wishlist.",
          matched_preference: "Wishlist Priority",
          shopping_url: item.product_url ?? undefined,
        });
      }
    }

    // 2. Rank categories from positive discovery swipes
    const cardById = new Map(input.cards.map((c) => [c.id, c]));
    const catById = new Map(input.categories.map((c) => [c.id, c]));
    const catWeights = new Map<string, number>();

    for (const pref of input.preferences) {
      if (pref.preference_strength !== "LOVE" && pref.preference_strength !== "LIKE") {
        continue;
      }
      const card = cardById.get(pref.discovery_card_id);
      if (!card) continue;
      const cat = catById.get(card.category_id);
      if (!cat) continue;
      const w = pref.preference_strength === "LOVE" ? 3 : 1;
      catWeights.set(cat.name, (catWeights.get(cat.name) ?? 0) + w);
    }

    const sortedCategories = Array.from(catWeights.entries()).sort(
      (a, b) => b[1] - a[1]
    );

    for (const [catName, score] of sortedCategories) {
      if (violatesAvoid(catName)) continue;
      const bank = CURATED_IDEA_BANK.find((b) => b.categoryMatch === catName);
      if (!bank) continue;

      for (const candidate of bank.ideas) {
        if (violatesAvoid(candidate.idea)) continue;
        recommendations.push({
          id: `rec-${catName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${recommendations.length}`,
          idea: candidate.idea,
          category: catName,
          estimated_budget_range: budgetRange,
          reason: candidate.reason,
          matched_preference: score >= 3 ? "Loved Vibe" : "Liked Vibe",
        });
        if (recommendations.length >= 6) break;
      }
      if (recommendations.length >= 6) break;
    }

    // 3. Fallback thoughtful ideas if recipient hasn't completed discovery yet
    if (recommendations.length === 0) {
      recommendations.push(
        {
          id: "fallback-1",
          idea: "Handwritten note paired with an experience or local cafe voucher",
          category: "Thoughtful Universal",
          estimated_budget_range: budgetRange,
          reason:
            "Great fallback while waiting for your recipient to answer an anonymous question.",
          matched_preference: "Universal Fit",
        },
        {
          id: "fallback-2",
          idea: "Minimalist insulated mug & curated artisanal treat box",
          category: "Cosy Classic",
          estimated_budget_range: budgetRange,
          reason:
            "Ask them anonymously about dietary notes or favourite drinks to personalise it!",
          matched_preference: "Universal Fit",
        }
      );
    }

    return recommendations.slice(0, 6);
  },
};

export function generateGiftRecommendations(
  input: RecommendationInput,
  provider: RecommendationProvider = ruleBasedRecommendationProvider
): GiftRecommendation[] {
  return provider.generate(input);
}


import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canTransitionEventStatus,
  isRevealAuthorisedNow,
} from "@/lib/domain/event-lifecycle";
import { computeGiftPersonality } from "@/lib/domain/personality";
import { generateGiftRecommendations } from "@/lib/domain/recommendations";
import {
  SEED_DISCOVERY_CARDS,
  SEED_GIFT_CATEGORIES,
} from "@/lib/db/catalog-seed";
import { validateSafeExternalUrl } from "@/lib/security/sanitize";
import { checkRateLimit, clearRateLimitBuckets } from "@/lib/security/rate-limit";

describe("Event Lifecycle State Machine", () => {
  it("enforces valid sequential transitions and blocks illegal jumps", () => {
    assert.equal(canTransitionEventStatus("DRAFT", "REGISTRATION_OPEN"), true);
    assert.equal(canTransitionEventStatus("REGISTRATION_OPEN", "REGISTRATION_CLOSED"), true);
    assert.equal(canTransitionEventStatus("REGISTRATION_CLOSED", "DRAW_COMPLETED"), true);
    assert.equal(canTransitionEventStatus("DRAFT", "REVEALED"), false);
    assert.equal(canTransitionEventStatus("CANCELLED", "REGISTRATION_OPEN"), false);
    assert.equal(canTransitionEventStatus("ARCHIVED", "MYSTERY_PERIOD"), false);
  });

  it("enforces server-authoritative reveal timing", () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 3600_000).toISOString();
    const baseConfig = {
      anonymous_messaging: true,
      gift_discovery: true,
      wishlist: true,
      clues: true,
      guess_your_santa: true,
      daily_challenges: true,
      leaderboard: true,
      event_memories: true,
      group_reveal: true,
      reveal_mode: "INDIVIDUAL" as const,
      prevent_reciprocal: true,
      min_participants: 3,
      clue_count: 3,
      clue_release_mode: "MANUAL" as const,
    };

    assert.equal(
      isRevealAuthorisedNow({
        status: "MYSTERY_PERIOD",
        reveal_at: future,
        configuration: baseConfig,
      }).authorised,
      false
    );

    assert.equal(
      isRevealAuthorisedNow({
        status: "GIFT_EXCHANGE",
        reveal_at: past,
        configuration: baseConfig,
      }).authorised,
      true
    );

    assert.equal(
      isRevealAuthorisedNow({
        status: "GIFT_EXCHANGE",
        reveal_at: past,
        configuration: { ...baseConfig, reveal_mode: "GROUP" },
      }).authorised,
      false
    );

    assert.equal(
      isRevealAuthorisedNow({
        status: "REVEALED",
        reveal_at: future,
        configuration: { ...baseConfig, reveal_mode: "GROUP" },
      }).authorised,
      true
    );
  });
});

describe("Gift Personality & Rule-Based Recommendations", () => {
  it("computes gift personality from swipes and filters avoided items in recommendations", () => {
    const prefs = [
      {
        id: "1",
        user_id: "u1",
        discovery_card_id: SEED_DISCOVERY_CARDS[1].id,
        preference_strength: "LOVE" as const,
        visibility: "ASSIGNED_SANTA" as const,
        created_at: "",
        updated_at: "",
      },
      {
        id: "2",
        user_id: "u1",
        discovery_card_id: SEED_DISCOVERY_CARDS[5].id,
        preference_strength: "LOVE" as const,
        visibility: "ASSIGNED_SANTA" as const,
        created_at: "",
        updated_at: "",
      },
    ];

    const personality = computeGiftPersonality(
      prefs,
      SEED_DISCOVERY_CARDS,
      SEED_GIFT_CATEGORIES
    );
    assert.equal(personality.personalityType, "The Foodie");
    assert.ok(personality.topCategories.includes("Coffee & Tea"));

    const recs = generateGiftRecommendations({
      preferences: prefs,
      cards: SEED_DISCOVERY_CARDS,
      categories: SEED_GIFT_CATEGORIES,
      wishlist: [],
      constraints: [
        {
          id: "c1",
          user_id: "u1",
          constraint_type: "DO_NOT_WANT",
          description: "Chocolate or sweet snacks",
          visibility: "ASSIGNED_SANTA",
          created_at: "",
        },
      ],
      minBudget: 10000,
      maxBudget: 25000,
      currencyCode: "NGN",
    });

    assert.ok(recs.length > 0);
    assert.ok(recs.every((r) => !r.idea.toLowerCase().includes("chocolate")));
  });
});

describe("Security Sanitizers & Rate Limiter", () => {
  it("blocks XSS javascript: URLs and SSRF private network hosts", () => {
    assert.equal(
      validateSafeExternalUrl("https://example.com/gift"),
      "https://example.com/gift"
    );
    assert.throws(() => validateSafeExternalUrl("javascript:alert(1)"));
    assert.throws(() => validateSafeExternalUrl("http://127.0.0.1/admin"));
    assert.throws(() => validateSafeExternalUrl("http://169.254.169.254/latest/meta-data"));
    assert.throws(() => validateSafeExternalUrl("http://localhost:3000"));
  });

  it("enforces sliding-window rate limits", () => {
    clearRateLimitBuckets();
    assert.equal(checkRateLimit("test-key", 2, 10_000).allowed, true);
    assert.equal(checkRateLimit("test-key", 2, 10_000).allowed, true);
    assert.equal(checkRateLimit("test-key", 2, 10_000).allowed, false);
  });
});

// Runs comprehensive unit, matching-engine (3..500), and security/confidentiality tests
// directly against the real TypeScript codebase using Node 22 built-in test runner.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it, beforeEach } from "node:test";

process.env.VITEST = "1";
process.env.APPLICATION_ENVIRONMENT = "development";

const { generateSecretSantaMatching, verifyMatchingInvariants } = await import(
  "@/lib/domain/matching"
);
const { canTransitionEventStatus, isRevealAuthorisedNow } = await import(
  "@/lib/domain/event-lifecycle"
);
const { computeGiftPersonality } = await import("@/lib/domain/personality");
const { generateGiftRecommendations } = await import("@/lib/domain/recommendations");
const { SEED_DISCOVERY_CARDS, SEED_GIFT_CATEGORIES } = await import(
  "@/lib/db/catalog-seed"
);
const { validateSafeExternalUrl } = await import("@/lib/security/sanitize");
const { checkRateLimit, clearRateLimitBuckets } = await import(
  "@/lib/security/rate-limit"
);
const { awardPointsIdempotent, getDb, resetTestDb } = await import("@/lib/db/store");
const { DEMO_INVITE_TOKEN_OPEN } = await import("@/lib/db/demo-seed");
const {
  acceptInvitationService,
  createEventService,
  createInvitationService,
  deleteAccountService,
  executeAndPublishDrawService,
  getAdminStatisticsService,
  getConversationMessagesService,
  getMyRecipientService,
  getMySantaService,
  getOrganiserDashboardService,
  listMyConversationsService,
  previewInvitationService,
  resetDrawService,
  revokeInvitationService,
  sendAnonymousMessageService,
  submitSantaGuessService,
  transitionEventStatusService,
} = await import("@/lib/services/likewise-service");

describe("1. Cryptographic Matching Engine (3 to 500 participants)", () => {
  for (const size of [3, 5, 10, 25, 100, 500]) {
    it(`generates valid bijective anti-reciprocal derangement for ${size} participants`, () => {
      const ids = Array.from({ length: size }, (_, i) => `m-${i + 1}`);
      const res = generateSecretSantaMatching(ids, [], {
        preventReciprocal: true,
        minParticipants: 3,
      });
      assert.equal(res.feasible, true);
      assert.equal(res.sampleAssignments.length, size);
      const check = verifyMatchingInvariants(ids, [], res.sampleAssignments, true);
      assert.equal(check.valid, true, check.error);
    });
  }

  it("respects directional & mutual exclusions and rejects impossible constraints", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const exclusions = [
      { giverId: "a", excludedRecipientId: "b" },
      { giverId: "b", excludedRecipientId: "a" },
      { giverId: "c", excludedRecipientId: "d" },
      { giverId: "d", excludedRecipientId: "c" },
    ];
    for (let i = 0; i < 15; i++) {
      const res = generateSecretSantaMatching(ids, exclusions, {
        preventReciprocal: true,
      });
      assert.equal(res.feasible, true);
      assert.equal(
        verifyMatchingInvariants(ids, exclusions, res.sampleAssignments, true).valid,
        true
      );
    }

    const impossible = generateSecretSantaMatching(
      ["a", "b", "c", "d"],
      [
        { giverId: "a", excludedRecipientId: "b" },
        { giverId: "a", excludedRecipientId: "c" },
        { giverId: "a", excludedRecipientId: "d" },
      ]
    );
    assert.equal(impossible.feasible, false);
    assert.equal(impossible.sampleAssignments, undefined);
  });
});

describe("2. Event Lifecycle, Personality, Recommendations & Sanitizers", () => {
  it("enforces valid event state transitions and server-authoritative reveal gate", () => {
    assert.equal(canTransitionEventStatus("DRAFT", "REGISTRATION_OPEN"), true);
    assert.equal(canTransitionEventStatus("DRAFT", "REVEALED"), false);
    assert.equal(canTransitionEventStatus("CANCELLED", "REGISTRATION_OPEN"), false);

    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 3600_000).toISOString();
    const cfg = { reveal_mode: "INDIVIDUAL" };
    assert.equal(
      isRevealAuthorisedNow({ status: "MYSTERY_PERIOD", reveal_at: future, configuration: cfg }).authorised,
      false
    );
    assert.equal(
      isRevealAuthorisedNow({ status: "GIFT_EXCHANGE", reveal_at: past, configuration: cfg }).authorised,
      true
    );
  });

  it("computes gift personality and filters DO_NOT_WANT items in recommendations", () => {
    const prefs = [
      { id: "1", user_id: "u1", discovery_card_id: SEED_DISCOVERY_CARDS[1].id, preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: "", updated_at: "" },
      { id: "2", user_id: "u1", discovery_card_id: SEED_DISCOVERY_CARDS[5].id, preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: "", updated_at: "" },
    ];
    const pers = computeGiftPersonality(prefs, SEED_DISCOVERY_CARDS, SEED_GIFT_CATEGORIES);
    assert.equal(pers.personalityType, "The Foodie");

    const recs = generateGiftRecommendations({
      preferences: prefs,
      cards: SEED_DISCOVERY_CARDS,
      categories: SEED_GIFT_CATEGORIES,
      wishlist: [],
      constraints: [
        { id: "c1", user_id: "u1", constraint_type: "DO_NOT_WANT", description: "Chocolate snacks", visibility: "ASSIGNED_SANTA", created_at: "" },
      ],
      minBudget: 15000,
      maxBudget: 30000,
      currencyCode: "NGN",
    });
    assert.ok(recs.length > 0);
    assert.ok(recs.every((r) => !r.idea.toLowerCase().includes("chocolate")));
  });

  it("blocks XSS & SSRF URLs and enforces rate limits", () => {
    assert.equal(validateSafeExternalUrl("https://example.com/item"), "https://example.com/item");
    assert.throws(() => validateSafeExternalUrl("javascript:alert(1)"));
    assert.throws(() => validateSafeExternalUrl("http://127.0.0.1/secret"));
    assert.throws(() => validateSafeExternalUrl("http://169.254.169.254/latest/meta-data"));

    clearRateLimitBuckets();
    assert.equal(checkRateLimit("k", 2, 10_000).allowed, true);
    assert.equal(checkRateLimit("k", 2, 10_000).allowed, true);
    assert.equal(checkRateLimit("k", 2, 10_000).allowed, false);
  });
});

describe("3. Security, Confidentiality & Multi-Event Isolation", () => {
  beforeEach(() => {
    resetTestDb();
  });

  it("enforces cross-event isolation and blocks early Santa reveals", () => {
    const db = getDb();
    const amara = db.profiles.find((p) => p.id === "prof-amara");
    const tunde = db.profiles.find((p) => p.id === "prof-tunde");

    assert.throws(() => getMyRecipientService("evt-cozy-friends", tunde.id), /not an authorised member/i);
    assert.throws(() => listMyConversationsService("evt-cozy-friends", tunde.id), /not an authorised member/i);

    const { event: priv } = createEventService(amara, {
      name: "Private Circle",
      currency_code: "USD",
      minimum_budget: 20,
      maximum_budget: 50,
      registration_deadline: new Date(Date.now() + 86400_000).toISOString(),
      draw_at: new Date(Date.now() + 2 * 86400_000).toISOString(),
      gift_exchange_at: new Date(Date.now() + 5 * 86400_000).toISOString(),
      reveal_at: new Date(Date.now() + 6 * 86400_000).toISOString(),
      timezone: "UTC",
      visibility: "PRIVATE",
      delivery_method: "REMOTE",
    });
    assert.throws(() => getOrganiserDashboardService(priv.id, tunde.id));

    // Early reveal blocked
    assert.throws(() => getMySantaService("evt-studio-santa", "prof-amara"), /locked|not open/i);

    // Correct Santa guess scored after authorised reveal
    submitSantaGuessService("evt-studio-santa", "prof-amara", {
      guessed_member_id: "mem-1-maya",
      confidence_score: 95,
      lock: true,
    });
    transitionEventStatusService("evt-studio-santa", "prof-amara", "GIFT_EXCHANGE");
    transitionEventStatusService("evt-studio-santa", "prof-amara", "REVEALED");
    const revealed = getMySantaService("evt-studio-santa", "prof-amara");
    assert.equal(revealed.santa.display_name, "Maya Lin");
    assert.equal(revealed.guess_result.correct, true);
    assert.equal(revealed.guess_result.points_earned, 50);
  });

  it("protects anonymous messaging identities, organiser isolation, and ONLY_ME wishlist privacy", () => {
    const view = getConversationMessagesService("conv-5", "prof-amara");
    assert.equal(view.my_role, "RECIPIENT");
    assert.ok(!/Maya/i.test(view.counterpart_label));
    for (const msg of view.messages) {
      const s = JSON.stringify(msg);
      assert.ok(!s.includes("prof-maya"));
      assert.ok(!s.includes("mem-1-maya"));
      assert.ok(!s.includes("sender_member_id"));
    }

    // Unauthorised participants & organiser cannot read other conversations
    assert.throws(() => getConversationMessagesService("conv-5", "prof-rohan"), /not authorised/i);
    assert.throws(() => getConversationMessagesService("conv-2", "prof-amara"), /not authorised/i);

    // Organiser dashboard never exposes assignments or message contents
    const dashJson = JSON.stringify(getOrganiserDashboardService("evt-studio-santa", "prof-amara"));
    assert.ok(!dashJson.includes("santa_member_id"));
    assert.ok(!dashJson.includes("Whole-bean medium roast"));

    // Wishlist ONLY_ME hidden from Santa
    const mission = getMyRecipientService("evt-studio-santa", "prof-amara");
    const names = mission.recipient.wishlist.map((w) => w.item_name);
    assert.ok(names.some((n) => n.includes("Ethiopian whole-bean coffee")));
    assert.ok(!names.some((n) => n.includes("Mirror-less camera lens")));
  });

  it("enforces duplicate join protection, revoked invites, single draw, reset invalidation, admin RBAC, and account deletion", async () => {
    const db = getDb();
    const tunde = db.profiles.find((p) => p.id === "prof-tunde");

    const preview = previewInvitationService(DEMO_INVITE_TOKEN_OPEN);
    assert.ok(!JSON.stringify(preview).includes("participants"));

    assert.equal(acceptInvitationService(DEMO_INVITE_TOKEN_OPEN, tunde).already_member, false);
    assert.equal(acceptInvitationService(DEMO_INVITE_TOKEN_OPEN, tunde).already_member, true);

    const inv = createInvitationService("evt-cozy-friends", "prof-rohan");
    revokeInvitationService(inv.id, "prof-rohan");
    assert.throws(() => previewInvitationService(inv.token), /revoked/i);

    const draw = await executeAndPublishDrawService("evt-cozy-friends", "prof-rohan", true);
    assert.equal(draw.status, "PUBLISHED");
    await assert.rejects(() => executeAndPublishDrawService("evt-cozy-friends", "prof-rohan", true), /already exists/i);

    const m = getMyRecipientService("evt-cozy-friends", "prof-rohan");
    sendAnonymousMessageService(m.conversation_id, "prof-rohan", "Hello secret friend");
    await assert.rejects(() => resetDrawService("evt-cozy-friends", "prof-rohan", false), /Explicit confirmation/i);
    await resetDrawService("evt-cozy-friends", "prof-rohan", true);
    assert.throws(() => getConversationMessagesService(m.conversation_id, "prof-rohan"), /no longer active/i);

    // Points idempotency
    assert.equal(awardPointsIdempotent({ eventId: "evt-studio-santa", participantMemberId: "mem-1-tunde", activityType: "CREATE_WISHLIST", referenceId: "w", points: 10 }), true);
    assert.equal(awardPointsIdempotent({ eventId: "evt-studio-santa", participantMemberId: "mem-1-tunde", activityType: "CREATE_WISHLIST", referenceId: "w", points: 10 }), false);

    // Admin RBAC
    assert.throws(() => getAdminStatisticsService("prof-rohan"), /restricted/i);
    assert.ok(getAdminStatisticsService("prof-amara").totals.total_events >= 2);

    // Account deletion
    deleteAccountService("prof-tunde");
    assert.equal(db.profiles.find((p) => p.id === "prof-tunde").display_name, "Deleted User");

    // Verify all 32 tables have RLS enabled in SQL migration
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "0002_rls_policies.sql"),
      "utf-8"
    );
    assert.equal((rlsSql.match(/ENABLE ROW LEVEL SECURITY;/g) ?? []).length, 32);
    assert.ok(!/CREATE POLICY.*ON public\.assignments/i.test(rlsSql));
    assert.ok(!/CREATE POLICY.*ON public\.conversation_members/i.test(rlsSql));
  });
});


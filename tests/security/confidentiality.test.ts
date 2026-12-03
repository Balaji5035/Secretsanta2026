import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";
import { awardPointsIdempotent, getDb, resetTestDb } from "@/lib/db/store";
import {
  acceptInvitationService,
  adminResetUserPasswordService,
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
} from "@/lib/services/likewise-service";
import { buildCleanChristmasState, CLEAN_EVENT_ID, DEMO_INVITE_TOKEN_OPEN } from "@/lib/db/demo-seed";
import { verifyDevPassword } from "@/lib/security/crypto";

process.env.VITEST = "1";
process.env.APPLICATION_ENVIRONMENT = "development";

describe("Security, Assignment Confidentiality & Multi-Event Isolation (BRD Section 22.3)", () => {
  beforeEach(() => {
    resetTestDb();
  });

  it("enforces strict cross-event isolation between Event A and Event B", () => {
    const db = getDb();
    const amara = db.profiles.find((p) => p.id === "prof-amara")!;
    const tunde = db.profiles.find((p) => p.id === "prof-tunde")!;

    assert.throws(
      () => getMyRecipientService("evt-cozy-friends", tunde.id),
      /not an authorised member/i
    );
    assert.throws(
      () => listMyConversationsService("evt-cozy-friends", tunde.id),
      /not an authorised member/i
    );

    const { event: privateEvent } = createEventService(amara, {
      name: "Secret Family Circle",
      currency_code: "USD",
      minimum_budget: 20,
      maximum_budget: 40,
      registration_deadline: new Date(Date.now() + 86400_000).toISOString(),
      draw_at: new Date(Date.now() + 2 * 86400_000).toISOString(),
      gift_exchange_at: new Date(Date.now() + 5 * 86400_000).toISOString(),
      reveal_at: new Date(Date.now() + 6 * 86400_000).toISOString(),
      timezone: "UTC",
      visibility: "PRIVATE",
      delivery_method: "REMOTE",
    });

    assert.throws(() => getOrganiserDashboardService(privateEvent.id, tunde.id));
  });

  it("never exposes Santa identity before server-authoritative Grand Reveal", () => {
    assert.throws(
      () => getMySantaService("evt-studio-santa", "prof-amara"),
      /locked|not open/i
    );
    assert.throws(() => getMySantaService("evt-studio-santa", "prof-rohan"));

    submitSantaGuessService("evt-studio-santa", "prof-amara", {
      guessed_member_id: "mem-1-maya",
      confidence_score: 90,
      lock: true,
    });

    transitionEventStatusService("evt-studio-santa", "prof-amara", "GIFT_EXCHANGE");
    transitionEventStatusService("evt-studio-santa", "prof-amara", "REVEALED");

    const reveal = getMySantaService("evt-studio-santa", "prof-amara");
    assert.equal(reveal.revealed, true);
    assert.equal(reveal.santa.display_name, "Maya Lin");
    assert.equal(reveal.guess_result?.correct, true);
    assert.equal(reveal.guess_result?.points_earned, 50);
  });

  it("enforces anonymous messaging identity protection and rejects unauthorised access", () => {
    const amaraView = getConversationMessagesService("conv-5", "prof-amara");
    assert.equal(amaraView.my_role, "RECIPIENT");
    assert.doesNotMatch(amaraView.counterpart_label, /Maya/i);
    for (const msg of amaraView.messages) {
      const serialized = JSON.stringify(msg);
      assert.ok(!serialized.includes("prof-maya"));
      assert.ok(!serialized.includes("mem-1-maya"));
      assert.ok(!serialized.includes("Maya"));
      assert.ok(!serialized.includes("sender_member_id"));
    }

    assert.throws(
      () => getConversationMessagesService("conv-5", "prof-rohan"),
      /not authorised/i
    );
    assert.throws(
      () => getConversationMessagesService("conv-2", "prof-amara"),
      /not authorised/i
    );
  });

  it("prevents organiser dashboard from leaking individual assignments or private chat bodies", () => {
    const dash = getOrganiserDashboardService("evt-studio-santa", "prof-amara");
    const serialized = JSON.stringify(dash);
    assert.ok(!serialized.includes("santa_member_id"));
    assert.ok(!serialized.includes("recipient_member_id"));
    assert.ok(!serialized.includes("Whole-bean medium roast"));
  });

  it("enforces wishlist ONLY_ME visibility so Santa never sees private wishlist items", () => {
    const mission = getMyRecipientService("evt-studio-santa", "prof-amara");
    assert.equal(mission.assigned, true);
    assert.equal(mission.recipient?.display_name, "Rohan Mehta");
    const names = mission.recipient!.wishlist.map((w) => w.item_name);
    assert.ok(names.some((n) => n.includes("Ethiopian whole-bean coffee")));
    assert.ok(!names.some((n) => n.includes("Mirror-less camera lens")));
  });

  it("prevents duplicate joins and blocks revoked invitation tokens", () => {
    const db = getDb();
    const tunde = db.profiles.find((p) => p.id === "prof-tunde")!;

    const preview = previewInvitationService(DEMO_INVITE_TOKEN_OPEN);
    assert.ok(!JSON.stringify(preview).includes("participants"));

    const join1 = acceptInvitationService(DEMO_INVITE_TOKEN_OPEN, tunde);
    assert.equal(join1.already_member, false);

    const join2 = acceptInvitationService(DEMO_INVITE_TOKEN_OPEN, tunde);
    assert.equal(join2.already_member, true);
    const tundeRows = db.event_members.filter(
      (m) => m.event_id === "evt-cozy-friends" && m.user_id === tunde.id
    );
    assert.equal(tundeRows.length, 1);

    const fresh = createInvitationService("evt-cozy-friends", "prof-rohan");
    revokeInvitationService(fresh.id, "prof-rohan");
    assert.throws(() => previewInvitationService(fresh.token), /revoked/i);
  });

  it("allows only one published draw, prevents duplicate draws, and invalidates chats on controlled reset", async () => {
    const drawRes = await executeAndPublishDrawService(
      "evt-cozy-friends",
      "prof-rohan",
      true
    );
    assert.equal(drawRes.status, "PUBLISHED");

    await assert.rejects(
      () => executeAndPublishDrawService("evt-cozy-friends", "prof-rohan", true),
      /already exists/i
    );

    const mission = getMyRecipientService("evt-cozy-friends", "prof-rohan");
    assert.equal(mission.assigned, true);
    const convId = mission.conversation_id!;
    sendAnonymousMessageService(convId, "prof-rohan", "Testing chat before reset");

    await assert.rejects(
      () => resetDrawService("evt-cozy-friends", "prof-rohan", false),
      /Explicit confirmation/i
    );

    const reset = await resetDrawService("evt-cozy-friends", "prof-rohan", true);
    assert.equal(reset.reset, true);

    assert.throws(
      () => getConversationMessagesService(convId, "prof-rohan"),
      /no longer active/i
    );
  });

  it("enforces idempotent points awards, admin RBAC, and account deletion anonymisation", () => {
    const first = awardPointsIdempotent({
      eventId: "evt-studio-santa",
      participantMemberId: "mem-1-tunde",
      activityType: "CREATE_WISHLIST",
      referenceId: "wishlist",
      points: 10,
    });
    const duplicate = awardPointsIdempotent({
      eventId: "evt-studio-santa",
      participantMemberId: "mem-1-tunde",
      activityType: "CREATE_WISHLIST",
      referenceId: "wishlist",
      points: 10,
    });
    assert.equal(first, true);
    assert.equal(duplicate, false);

    assert.throws(() => getAdminStatisticsService("prof-rohan"), /restricted/i);
    const adminStats = getAdminStatisticsService("prof-amara");
    assert.ok(adminStats.totals.total_events >= 2);

    deleteAccountService("prof-tunde");
    const db = getDb();
    const deleted = db.profiles.find((p) => p.id === "prof-tunde")!;
    assert.equal(deleted.display_name, "Deleted User");
    assert.equal(deleted.is_suspended, true);
  });

  it("verifies Supabase RLS migration enables RLS on all 32 tables with zero client policies on assignments & conversation_members", () => {
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "0002_rls_policies.sql"),
      "utf-8"
    );
    const enableMatches = rlsSql.match(/ENABLE ROW LEVEL SECURITY;/g) ?? [];
    assert.equal(enableMatches.length, 32);
    assert.doesNotMatch(rlsSql, /CREATE POLICY.*ON public\.assignments/i);
    assert.doesNotMatch(rlsSql, /CREATE POLICY.*ON public\.conversation_members/i);
  });

  it("excludes Admin from Tolaram Secret Santa draw, exposes match tracker to Admin, and enforces Admin-only password reset", async () => {
    const clean = buildCleanChristmasState();
    resetTestDb(clean);

    // Add 3 real participants
    const now = new Date().toISOString();
    for (const [id, name] of [
      ["p1", "Alice"],
      ["p2", "Bob"],
      ["p3", "Charlie"],
    ]) {
      clean.profiles.push({
        id,
        auth_user_id: `auth-${id}`,
        username: name.toLowerCase(),
        display_name: name,
        avatar_url: null,
        nickname: name,
        bio: null,
        country_code: null,
        currency_code: "INR",
        timezone: "Asia/Kolkata",
        privacy_settings: clean.profiles[0].privacy_settings,
        onboarding_completed: true,
        is_suspended: false,
        created_at: now,
        updated_at: now,
      });
      clean.event_members.push({
        id: `mem-${id}`,
        event_id: CLEAN_EVENT_ID,
        user_id: id,
        role: "PARTICIPANT",
        membership_status: "CONFIRMED",
        joined_at: now,
        confirmed_at: now,
        discovery_completed: true,
        created_at: now,
        updated_at: now,
      });
    }

    const draw = await executeAndPublishDrawService(CLEAN_EVENT_ID, "prof-admin", true);
    // Only the 3 participants are matched; Admin is excluded!
    assert.equal(draw.participant_count, 3);

    const dash = getOrganiserDashboardService(CLEAN_EVENT_ID, "prof-admin");
    assert.equal(dash.participants.length, 3);
    assert.equal(dash.matches_tracker?.length, 3);
    assert.ok(dash.matches_tracker?.every((m) => m.santa_user_id !== "prof-admin"));

    // Non-admin cannot reset passwords
    assert.throws(
      () => adminResetUserPasswordService("p1", "p2", "NewPass@2026"),
      /restricted/i
    );

    // Admin can reset a participant's password
    const resetRes = adminResetUserPasswordService("prof-admin", "p1", "Tolaram@9999");
    assert.equal(resetRes.reset, true);
    const alice = clean.profiles.find((p) => p.id === "p1")!;
    assert.equal(verifyDevPassword("Tolaram@9999", alice.dev_password_hash), true);
  });
});

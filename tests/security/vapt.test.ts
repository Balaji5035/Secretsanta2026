import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { getDb, resetTestDb } from "@/lib/db/store";
import { buildCleanChristmasState, CLEAN_EVENT_ID } from "@/lib/db/demo-seed";
import {
  hashDevPassword,
  signValue,
  verifyDevPassword,
  verifySignedValue,
} from "@/lib/security/crypto";
import {
  sanitizePlainText,
  validateImageUpload,
  validateSafeExternalUrl,
} from "@/lib/security/sanitize";
import { checkRateLimit, clearRateLimitBuckets } from "@/lib/security/rate-limit";
import { sanitizeProfileForClient } from "@/lib/auth/session";
import { updateEventSchema } from "@/lib/validation/schemas";
import {
  adminResetUserPasswordService,
  changeOwnPasswordService,
  createEventService,
  createWishlistItemService,
  executeAndPublishDrawService,
  getAdminStatisticsService,
  getConversationMessagesService,
  getMyReceivedCluesService,
  getMyRecipientService,
  getMySantaService,
  getOrganiserDashboardService,
  requireAdmin,
  savePreferenceService,
  sendAnonymousMessageService,
  submitClueService,
  submitSantaGuessService,
  transitionEventStatusService,
  updateMyGiftProgressService,
} from "@/lib/services/likewise-service";
import { SEED_DISCOVERY_CARDS } from "@/lib/db/catalog-seed";

process.env.VITEST = "1";
process.env.APPLICATION_ENVIRONMENT = "development";

describe("VAPT Security & Functional QA Suite — Tolaram Secret Santa 2026", () => {
  beforeEach(() => {
    resetTestDb(buildCleanChristmasState());
    clearRateLimitBuckets();
  });

  it("VAPT-01: Rejects forged/tampered session cookies and strips dev_password_hash from client DTOs", () => {
    const secret = "test-strong-session-secret-32-bytes";
    const valid = signValue("prof-admin", secret);
    assert.equal(verifySignedValue(valid, secret), "prof-admin");

    // Tamper payload
    const [, sig] = valid.split(".");
    assert.equal(verifySignedValue(`prof-rohan.${sig}`, secret), null);
    // Forged signature
    assert.equal(verifySignedValue("prof-admin.forgedsig", secret), null);
    // Wrong secret
    assert.equal(verifySignedValue(valid, "wrong-secret"), null);

    // Password hash must NEVER be returned by sanitizeProfileForClient
    const db = getDb();
    const admin = db.profiles.find((p) => p.id === "prof-admin")!;
    assert.ok(admin.dev_password_hash);
    const safe = sanitizeProfileForClient(admin);
    assert.equal("dev_password_hash" in safe!, false);
    assert.ok(!JSON.stringify(safe).includes(admin.dev_password_hash!));
  });

  it("VAPT-02: Enforces per-password random 16-byte salts for scrypt hashing", () => {
    const h1 = hashDevPassword("Tolaram@2026");
    const h2 = hashDevPassword("Tolaram@2026");
    assert.notEqual(h1, h2);
    assert.equal(verifyDevPassword("Tolaram@2026", h1), true);
    assert.equal(verifyDevPassword("Tolaram@2026", h2), true);
    assert.equal(verifyDevPassword("WrongPass", h1), false);
  });

  it("VAPT-03: Blocks spoofed image uploads (XSS SVG/HTML disguised as PNG) via magic bytes", () => {
    const fakeSvgAsBase64 = Buffer.from("<svg onload=alert(1)></svg>").toString("base64");
    assert.throws(
      () => validateImageUpload("image/png", 100, fakeSvgAsBase64),
      /do not match/i
    );

    // Valid PNG header: 89 50 4E 47 0D 0A 1A 0A
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString(
      "base64"
    );
    assert.doesNotThrow(() => validateImageUpload("image/png", 100, validPng));

    // Reject oversized (>5MB)
    assert.throws(() => validateImageUpload("image/png", 6 * 1024 * 1024), /5 MB/i);
  });

  it("VAPT-04: Blocks SSRF, XSS URLs, control-char injection, and mass assignment", () => {
    for (const badUrl of [
      "javascript:alert(document.cookie)",
      "data:text/html,<script>alert(1)</script>",
      "http://127.0.0.1:3000/api/admin/statistics",
      "http://169.254.169.254/latest/meta-data/",
      "http://10.0.0.5/internal",
      "http://192.168.1.1/admin",
      "http://[::1]:8080",
    ]) {
      assert.throws(() => validateSafeExternalUrl(badUrl));
    }

    const cleaned = sanitizePlainText("Hello\u0000\u0007World\r\nNext", 100);
    assert.equal(cleaned, "HelloWorld\nNext");

    // Mass assignment rejected by strict configuration schema
    const massAssign = updateEventSchema.safeParse({
      name: "Legit Name",
      configuration: { malicious_flag: true },
    });
    assert.equal(massAssign.success, false);
  });

  it("VAPT-05: Enforces brute-force rate limiting on auth & messaging", () => {
    for (let i = 0; i < 10; i++) {
      assert.equal(checkRateLimit("auth-user:admin", 10, 300_000).allowed, true);
    }
    const blocked = checkRateLimit("auth-user:admin", 10, 300_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
  });

  it("QA-E2E: Full Tolaram Secret Santa 2026 lifecycle (Sign-up -> Vibe -> Wishlist -> Draw -> Chat -> Clues -> Guess -> Reveal -> Password Reset)", async () => {
    const db = getDb();
    const now = new Date().toISOString();

    // 1. Register 4 real participants
    const users = [
      { id: "u-priya", username: "priya", name: "Priya Sharma" },
      { id: "u-arjun", username: "arjun", name: "Arjun Nair" },
      { id: "u-zara", username: "zara", name: "Zara Bello" },
      { id: "u-kabir", username: "kabir", name: "Kabir Verma" },
    ];
    for (const u of users) {
      db.profiles.push({
        id: u.id,
        auth_user_id: `auth-${u.id}`,
        username: u.username,
        email: `${u.username}@tolaram.christmas`,
        dev_password_hash: hashDevPassword("Initial@2026"),
        display_name: u.name,
        avatar_url: null,
        nickname: u.name.split(" ")[0],
        bio: null,
        country_code: "IN",
        currency_code: "INR",
        timezone: "Asia/Kolkata",
        privacy_settings: db.profiles[0].privacy_settings,
        onboarding_completed: true,
        is_suspended: false,
        created_at: now,
        updated_at: now,
      });
      db.event_members.push({
        id: `mem-${u.id}`,
        event_id: CLEAN_EVENT_ID,
        user_id: u.id,
        role: "PARTICIPANT",
        membership_status: "CONFIRMED",
        joined_at: now,
        confirmed_at: now,
        discovery_completed: false,
        created_at: now,
        updated_at: now,
      });

      // Swipe 5 discovery cards
      for (let c = 0; c < 5; c++) {
        savePreferenceService(u.id, {
          discovery_card_id: SEED_DISCOVERY_CARDS[c].id,
          preference_strength: c % 2 === 0 ? "LOVE" : "LIKE",
          visibility: "ASSIGNED_SANTA",
        });
      }

      // Add wishlist item
      createWishlistItemService(u.id, {
        item_name: `${u.name.split(" ")[0]}'s Coffee Gift`,
        currency_code: "INR",
        estimated_price: 1200,
        priority: 1,
        quantity: 1,
        visibility: "ASSIGNED_SANTA",
      });
    }

    // 2. Non-admin blocked from draw & admin controls
    assert.throws(
      () => getAdminStatisticsService("u-priya"),
      /restricted/i
    );
    assert.throws(
      () => getOrganiserDashboardService(CLEAN_EVENT_ID, "u-priya"),
      /only the event organiser/i
    );

    // 3. Admin runs draw (Admin excluded; 4 participants matched)
    const draw = await executeAndPublishDrawService(CLEAN_EVENT_ID, "prof-admin", true);
    assert.equal(draw.participant_count, 4);

    // 4. Priya opens Secret Mission, updates gift status to GIFT_DELIVERED, sends anon chat & clue
    const priyaMission = getMyRecipientService(CLEAN_EVENT_ID, "u-priya");
    assert.equal(priyaMission.assigned, true);
    assert.ok(priyaMission.recipient?.display_name);
    assert.ok(priyaMission.recommendations && priyaMission.recommendations.length > 0);

    updateMyGiftProgressService(CLEAN_EVENT_ID, "u-priya", "GIFT_DELIVERED");
    sendAnonymousMessageService(
      priyaMission.conversation_id!,
      "u-priya",
      "Ho ho ho! Your gift is on the way!"
    );
    submitClueService(CLEAN_EVENT_ID, "u-priya", {
      clue_text: "I love pour-over coffee!",
      release_now: true,
    });

    // 5. Find Priya's recipient and verify anonymity + clue visibility
    const recUser = users.find((u) => u.name === priyaMission.recipient!.display_name)!;
    const recConvs = getConversationMessagesService(
      priyaMission.conversation_id!,
      recUser.id
    );
    assert.equal(recConvs.my_role, "RECIPIENT");
    assert.doesNotMatch(recConvs.counterpart_label, /Priya/i);
    assert.equal(recConvs.messages.length, 1);

    const recClues = getMyReceivedCluesService(CLEAN_EVENT_ID, recUser.id);
    assert.equal(recClues.length, 1);

    // 6. Recipient guesses Priya as Santa; early reveal must still fail
    submitSantaGuessService(CLEAN_EVENT_ID, recUser.id, {
      guessed_member_id: "mem-u-priya",
      confidence_score: 95,
      lock: true,
    });
    assert.throws(() => getMySantaService(CLEAN_EVENT_ID, recUser.id), /locked/i);

    // 7. Admin checks Match & Gift Accountability Tracker
    const dash = getOrganiserDashboardService(CLEAN_EVENT_ID, "prof-admin");
    assert.equal(dash.matches_tracker?.length, 4);
    const priyaMatch = dash.matches_tracker!.find((m) => m.santa_user_id === "u-priya")!;
    assert.equal(priyaMatch.gift_status, "GIFT_DELIVERED");

    // 8. Admin triggers Grand Reveal -> Recipient unwraps & gets +50 pts
    transitionEventStatusService(CLEAN_EVENT_ID, "prof-admin", "GIFT_EXCHANGE");
    transitionEventStatusService(CLEAN_EVENT_ID, "prof-admin", "REVEALED");
    const reveal = getMySantaService(CLEAN_EVENT_ID, recUser.id);
    assert.equal(reveal.santa.display_name, "Priya Sharma");
    assert.equal(reveal.guess_result?.correct, true);
    assert.equal(reveal.guess_result?.points_earned, 50);

    // 9. Admin resets Kabir's password, then Kabir changes his own password
    adminResetUserPasswordService("prof-admin", "u-kabir", "TempReset@2026");
    const kabir = db.profiles.find((p) => p.id === "u-kabir")!;
    assert.equal(verifyDevPassword("TempReset@2026", kabir.dev_password_hash), true);

    changeOwnPasswordService("u-kabir", "TempReset@2026", "KabirSecret@2026");
    assert.equal(verifyDevPassword("KabirSecret@2026", kabir.dev_password_hash), true);
  });

  it("VAPT-13: BCP backup requires Admin role and redacts all password hashes", () => {
    const db = getDb();
    assert.throws(() => requireAdmin("u-aarav"), /Administrator access is restricted/i);
    assert.doesNotThrow(() => requireAdmin("prof-admin"));

    // Simulate sanitized snapshot as produced by /api/admin/backup?format=json
    const sanitizedProfiles = db.profiles.map((p) => sanitizeProfileForClient(p));
    assert.ok(sanitizedProfiles.length > 0);
    for (const sp of sanitizedProfiles) {
      assert.ok(sp);
      assert.equal("dev_password_hash" in sp, false);
    }
  });

  it("VAPT-14: Multi-circle Late Joinees — Circle 2 auto-enrolls unassigned users & draws independently", async () => {
    const db = getDb();
    const adminProfile = db.profiles.find((p) => p.id === "prof-admin")!;

    // 1. Register & enroll 3 participants in Circle 1 (CLEAN_EVENT_ID starts clean with 0 participants)
    const circle1Users = [
      { id: "u-c1-1", name: "Aarav Sharma", username: "aarav.sharma" },
      { id: "u-c1-2", name: "Priya Nair", username: "priya.nair" },
      { id: "u-c1-3", name: "Kabir Mehta", username: "kabir.mehta" },
    ];
    for (const u of circle1Users) {
      db.profiles.push({
        id: u.id,
        auth_user_id: `auth-${u.id}`,
        username: u.username,
        email: `${u.username}@tolaram.local`,
        dev_password_hash: hashDevPassword("Tolaram@123"),
        display_name: u.name,
        avatar_url: null,
        nickname: null,
        bio: null,
        country_code: "IN",
        currency_code: "INR",
        timezone: "Asia/Kolkata",
        privacy_settings: { ...adminProfile.privacy_settings },
        onboarding_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      db.event_members.push({
        id: `mem-${u.id}`,
        event_id: CLEAN_EVENT_ID,
        user_id: u.id,
        role: "PARTICIPANT",
        membership_status: "CONFIRMED",
        joined_at: new Date().toISOString(),
        confirmed_at: new Date().toISOString(),
        discovery_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    const draw1 = await executeAndPublishDrawService(CLEAN_EVENT_ID, "prof-admin");
    assert.equal(draw1.participant_count, 3);

    // 2. Three late joinees register after Circle 1 has already drawn
    const lateUsers = [
      { id: "u-late-1", name: "Rohan Das", username: "rohan.das" },
      { id: "u-late-2", name: "Meera Nair", username: "meera.nair" },
      { id: "u-late-3", name: "Vikram Rao", username: "vikram.rao" },
    ];
    for (const lu of lateUsers) {
      db.profiles.push({
        id: lu.id,
        auth_user_id: `auth-${lu.id}`,
        username: lu.username,
        email: `${lu.username}@tolaram.local`,
        dev_password_hash: hashDevPassword("Tolaram@123"),
        display_name: lu.name,
        avatar_url: null,
        nickname: null,
        bio: null,
        country_code: "IN",
        currency_code: "INR",
        timezone: "Asia/Kolkata",
        privacy_settings: { ...adminProfile.privacy_settings },
        onboarding_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    // 3. Organiser dashboard reports 3 unassigned late joinees
    const dashBefore = getOrganiserDashboardService(CLEAN_EVENT_ID, "prof-admin");
    assert.equal(dashBefore.unassigned_users_count, 3);

    // 4. Admin creates Circle 2 with auto_enroll_unassigned=true
    const now = Date.now();
    const created = createEventService(adminProfile, {
      name: "Tolaram Secret Santa — Circle 2 (Late Joinees)",
      description: "Late joinees exchange",
      currency_code: "INR",
      minimum_budget: 500,
      maximum_budget: 2000,
      registration_deadline: new Date(now + 86400_000).toISOString(),
      draw_at: new Date(now + 2 * 86400_000).toISOString(),
      gift_exchange_at: new Date(now + 3 * 86400_000).toISOString(),
      reveal_at: new Date(now + 4 * 86400_000).toISOString(),
      timezone: "Asia/Kolkata",
      visibility: "INVITE_ONLY",
      delivery_method: "HYBRID",
      auto_enroll_unassigned: true,
    });

    assert.equal(created.auto_enrolled_count, 3);

    const dash2 = getOrganiserDashboardService(created.event.id, "prof-admin");
    assert.equal(dash2.unassigned_users_count, 0);
    assert.equal(dash2.all_circles.length, 2);
    assert.equal(dash2.participants.length, 3); // Admin is non-participant

    // 5. Run draw for Circle 2 independently
    const draw2 = await executeAndPublishDrawService(created.event.id, "prof-admin");
    assert.equal(draw2.participant_count, 3);

    // 6. Verify Circle 1 and Circle 2 assignments remain completely isolated
    const aaravRecipient = getMyRecipientService(CLEAN_EVENT_ID, "u-c1-1");
    assert.ok(aaravRecipient.recipient);
    assert.ok(["Priya Nair", "Kabir Mehta"].includes(aaravRecipient.recipient.display_name));

    const rohanRecipient = getMyRecipientService(created.event.id, "u-late-1");
    assert.ok(rohanRecipient.recipient);
    assert.ok(["Meera Nair", "Vikram Rao"].includes(rohanRecipient.recipient.display_name));

    // Circle 1 user cannot query Circle 2
    assert.throws(() => getMyRecipientService(created.event.id, "u-c1-1"), /not an authorised member/i);
  });
});


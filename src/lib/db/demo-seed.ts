import { hashDevPassword, hashToken } from "@/lib/security/crypto";
import { DEFAULT_DAILY_CHALLENGES } from "@/lib/domain/points";
import {
  SEED_DISCOVERY_CARDS,
  SEED_FEATURE_FLAGS,
  SEED_GIFT_CATEGORIES,
} from "./catalog-seed";
import type {
  AbuseReport,
  AppreciationMessage,
  Assignment,
  AuditLogEntry,
  ChallengeCompletion,
  ChallengeRecord,
  ClueRecord,
  Conversation,
  ConversationMember,
  DiscoveryCard,
  DrawVersion,
  EventAnnouncement,
  EventInvitation,
  EventMember,
  EventMemory,
  EventRecord,
  FeatureFlag,
  GiftCategory,
  GiftConstraint,
  GiftPersonality,
  GiftProgress,
  MatchingExclusion,
  MessageReadReceipt,
  MessageRecord,
  NotificationRecord,
  PlatformRole,
  PointsLedgerEntry,
  Profile,
  PushSubscriptionRecord,
  SantaGuess,
  UserPreference,
  WishlistItem,
} from "@/types/domain";

export interface DatabaseState {
  profiles: Profile[];
  events: EventRecord[];
  event_members: EventMember[];
  event_invitations: EventInvitation[];
  matching_exclusions: MatchingExclusion[];
  draw_versions: DrawVersion[];
  assignments: Assignment[];
  gift_categories: GiftCategory[];
  discovery_cards: DiscoveryCard[];
  user_preferences: UserPreference[];
  gift_personalities: GiftPersonality[];
  wishlist_items: WishlistItem[];
  gift_constraints: GiftConstraint[];
  conversations: Conversation[];
  conversation_members: ConversationMember[];
  messages: MessageRecord[];
  message_read_receipts: MessageReadReceipt[];
  clues: ClueRecord[];
  santa_guesses: SantaGuess[];
  gift_progress: GiftProgress[];
  challenges: ChallengeRecord[];
  challenge_completions: ChallengeCompletion[];
  points_ledger: PointsLedgerEntry[];
  notifications: NotificationRecord[];
  push_subscriptions: PushSubscriptionRecord[];
  event_memories: EventMemory[];
  appreciation_messages: AppreciationMessage[];
  event_announcements: EventAnnouncement[];
  abuse_reports: AbuseReport[];
  audit_logs: AuditLogEntry[];
  platform_roles: PlatformRole[];
  feature_flags: FeatureFlag[];
}

export const DEMO_INVITE_TOKEN_STUDIO = "demo-secretly-yours-lagos-2026";
export const DEMO_JOIN_CODE_STUDIO = "GIFT-2026";
export const DEMO_INVITE_TOKEN_OPEN = "demo-family-circle-open-2026";
export const DEMO_JOIN_CODE_OPEN = "COZY-2026";
export const CLEAN_EVENT_ID = "evt-christmas-2026";
export const CLEAN_INVITE_TOKEN = "tolaram-secret-santa-2026";
export const CLEAN_JOIN_CODE = "TOLARAM-2026";

/**
 * Clean, zero-fake-data starting state for Tolaram Secret Santa 2026.
 * Contains ONLY the Admin account (excluded from draw), 1 open Tolaram Secret Santa
 * event, and the gift discovery catalog (no fake participants, chats, clues, or draws).
 */
export function buildCleanChristmasState(): DatabaseState {
  const now = new Date();
  const iso = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * 86400 * 1000).toISOString();

  const adminUsername = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "SantaAdmin@2026";
  const adminDisplayName = process.env.ADMIN_DISPLAY_NAME || "Tolaram Santa Admin";
  const adminId = "prof-admin";
  const nowIso = now.toISOString();

  const profiles: Profile[] = [
    {
      id: adminId,
      auth_user_id: "auth-admin",
      username: adminUsername,
      email: `${adminUsername}@tolaram.christmas`,
      dev_password_hash: hashDevPassword(adminPassword),
      display_name: adminDisplayName,
      avatar_url: null,
      nickname: "Admin",
      bio: "Tolaram Secret Santa 2026 Administrator",
      country_code: null,
      currency_code: "NGN",
      timezone: "UTC",
      privacy_settings: {
        show_avatar_to_circle: true,
        show_wishlist_to_santa: true,
        allow_group_reveal_graph: true,
        allow_leaderboard: true,
        email_notifications: true,
        push_notifications: true,
      },
      onboarding_completed: true,
      is_suspended: false,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const events: EventRecord[] = [
    {
      id: CLEAN_EVENT_ID,
      owner_id: adminId,
      name: "Tolaram Secret Santa 2026",
      description:
        "Ho Ho Ho! Welcome to Tolaram Secret Santa 2026. Sign up, swipe your gift vibe, add your wishlist, and get ready for the Christmas Secret Draw!",
      cover_image_url: null,
      event_type: "SECRET_SANTA",
      theme: "tolaram-red-snow",
      currency_code: "NGN",
      minimum_budget: 15000,
      maximum_budget: 30000,
      registration_deadline: iso(10),
      draw_at: iso(11),
      gift_exchange_at: iso(22),
      reveal_at: iso(24),
      timezone: "Asia/Kolkata",
      status: "REGISTRATION_OPEN",
      visibility: "INVITE_ONLY",
      delivery_method: "HYBRID",
      configuration: {
        anonymous_messaging: true,
        gift_discovery: true,
        wishlist: true,
        clues: true,
        guess_your_santa: true,
        daily_challenges: true,
        leaderboard: true,
        event_memories: true,
        group_reveal: true,
        reveal_mode: "INDIVIDUAL",
        prevent_reciprocal: true,
        min_participants: 3,
        organisation_name: "Tolaram",
        additional_instructions:
          "Complete your gift vibe cards and wishlist before the Secret Draw, and mark your gift delivered once exchanged!",
        clue_count: 3,
        clue_release_mode: "MANUAL",
        exclude_organiser_from_draw: true,
        admin_can_view_matches: true,
      },
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const event_members: EventMember[] = [
    {
      id: "mem-christmas-admin",
      event_id: CLEAN_EVENT_ID,
      user_id: adminId,
      role: "ORGANISER",
      membership_status: "CONFIRMED",
      joined_at: nowIso,
      confirmed_at: nowIso,
      discovery_completed: false,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const event_invitations: EventInvitation[] = [
    {
      id: "inv-tolaram-2026",
      event_id: CLEAN_EVENT_ID,
      token_hash: hashToken(CLEAN_INVITE_TOKEN),
      join_code_hash: hashToken(CLEAN_JOIN_CODE),
      created_by: adminId,
      expires_at: iso(45),
      revoked_at: null,
      maximum_uses: 500,
      usage_count: 0,
      created_at: nowIso,
    },
    {
      id: "inv-santa-alias-2026",
      event_id: CLEAN_EVENT_ID,
      token_hash: hashToken("christmas-secret-santa-2026"),
      join_code_hash: hashToken("SANTA-2026"),
      created_by: adminId,
      expires_at: iso(45),
      revoked_at: null,
      maximum_uses: 500,
      usage_count: 0,
      created_at: nowIso,
    },
  ];

  const challenges: ChallengeRecord[] = DEFAULT_DAILY_CHALLENGES.map((c, idx) => ({
    id: `chal-xmas-${idx + 1}`,
    event_id: CLEAN_EVENT_ID,
    title: c.title,
    description: c.description,
    challenge_type: c.challenge_type,
    starts_at: iso(idx),
    ends_at: iso(24),
    points: c.points,
    status: idx === 0 ? "ACTIVE" : "SCHEDULED",
  }));

  const platform_roles: PlatformRole[] = [
    {
      id: "role-platform-admin",
      user_id: adminId,
      role: "PLATFORM_ADMIN",
      granted_by: null,
      granted_at: nowIso,
      revoked_at: null,
    },
  ];

  return {
    profiles,
    events,
    event_members,
    event_invitations,
    matching_exclusions: [],
    draw_versions: [],
    assignments: [],
    gift_categories: structuredClone(SEED_GIFT_CATEGORIES),
    discovery_cards: structuredClone(SEED_DISCOVERY_CARDS),
    user_preferences: [],
    gift_personalities: [],
    wishlist_items: [],
    gift_constraints: [],
    conversations: [],
    conversation_members: [],
    messages: [],
    message_read_receipts: [],
    clues: [],
    santa_guesses: [],
    gift_progress: [],
    challenges,
    challenge_completions: [],
    points_ledger: [],
    notifications: [],
    push_subscriptions: [],
    event_memories: [],
    appreciation_messages: [],
    event_announcements: [],
    abuse_reports: [],
    audit_logs: [],
    platform_roles,
    feature_flags: structuredClone(SEED_FEATURE_FLAGS),
  };
}

/**
 * Generates fictional development-only seed data for QA and local exploration.
 * Never used when APPLICATION_ENVIRONMENT === "production".
 */
export function buildDemoDatabaseState(): DatabaseState {
  const now = new Date();
  const iso = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * 86400 * 1000).toISOString();

  const defaultPrivacy = {
    show_avatar_to_circle: true,
    show_wishlist_to_santa: true,
    allow_group_reveal_graph: true,
    allow_leaderboard: true,
    email_notifications: true,
    push_notifications: true,
  };

  const adminPasswordHash = hashDevPassword("SantaAdmin@2026");
  const joineePasswordHash = hashDevPassword("GiftJoinee@2026");

  const profiles: Profile[] = [
    {
      id: "prof-amara",
      auth_user_id: "auth-amara",
      username: "admin",
      email: "admin@likewise.christmas",
      dev_password_hash: adminPasswordHash,
      display_name: "Amara Okafor",
      avatar_url: null,
      nickname: "Santa Admin",
      bio: "Christmas Secret Santa Organiser, specialty coffee lover, and stationery fan.",
      country_code: "NG",
      currency_code: "NGN",
      timezone: "Africa/Lagos",
      privacy_settings: defaultPrivacy,
      onboarding_completed: true,
      is_suspended: false,
      created_at: iso(-12),
      updated_at: iso(-2),
    },
    {
      id: "prof-rohan",
      auth_user_id: "auth-rohan",
      username: "rohan",
      email: "rohan@likewise.christmas",
      dev_password_hash: joineePasswordHash,
      display_name: "Rohan Mehta",
      avatar_url: null,
      nickname: "Ro",
      bio: "Product engineer who loves pour-over coffee, sci-fi books, and weekend treks.",
      country_code: "IN",
      currency_code: "INR",
      timezone: "Asia/Kolkata",
      privacy_settings: defaultPrivacy,
      onboarding_completed: true,
      is_suspended: false,
      created_at: iso(-11),
      updated_at: iso(-2),
    },
    {
      id: "prof-clara",
      auth_user_id: "auth-clara",
      username: "clara",
      email: "clara@likewise.christmas",
      dev_password_hash: joineePasswordHash,
      display_name: "Clara Mensah",
      avatar_url: null,
      nickname: "Clar",
      bio: "Creative strategist obsessed with ceramic mugs, indoor plants, and vinyl records.",
      country_code: "GB",
      currency_code: "GBP",
      timezone: "Europe/London",
      privacy_settings: defaultPrivacy,
      onboarding_completed: true,
      is_suspended: false,
      created_at: iso(-10),
      updated_at: iso(-2),
    },
    {
      id: "prof-tunde",
      auth_user_id: "auth-tunde",
      username: "tunde",
      email: "tunde@likewise.christmas",
      dev_password_hash: joineePasswordHash,
      display_name: "Tunde Adeyemi",
      avatar_url: null,
      nickname: "TJ",
      bio: "Minimalist desk setups, board game nights, and dark chocolate enthusiast.",
      country_code: "NG",
      currency_code: "NGN",
      timezone: "Africa/Lagos",
      privacy_settings: defaultPrivacy,
      onboarding_completed: true,
      is_suspended: false,
      created_at: iso(-9),
      updated_at: iso(-1),
    },
    {
      id: "prof-maya",
      auth_user_id: "auth-maya",
      username: "maya",
      email: "maya@likewise.christmas",
      dev_password_hash: joineePasswordHash,
      display_name: "Maya Lin",
      avatar_url: null,
      nickname: "May",
      bio: "Film photography, watercolour sketchbooks, and discovering hidden brunch spots.",
      country_code: "US",
      currency_code: "USD",
      timezone: "America/New_York",
      privacy_settings: defaultPrivacy,
      onboarding_completed: true,
      is_suspended: false,
      created_at: iso(-8),
      updated_at: iso(-1),
    },
  ];

  // Event 1: Active Mystery Period (already drawn, ready for Mission, Chat, Clues, Guess, Challenges)
  const event1Id = "evt-studio-santa";
  // Event 2: Open Registration (ready for invitations, exclusions, running a fresh draw)
  const event2Id = "evt-cozy-friends";

  const events: EventRecord[] = [
    {
      id: event1Id,
      owner_id: "prof-amara",
      name: "Christmas Secret Santa 2026 — Secretly Yours",
      description:
        "Our Christmas Secret Santa exchange! Discover gift vibes, chat anonymously, drop playful clues, and unwrap together at the Grand Reveal.",
      cover_image_url: null,
      event_type: "SECRET_SANTA",
      theme: "secretly-yours",
      currency_code: "NGN",
      minimum_budget: 20000,
      maximum_budget: 35000,
      registration_deadline: iso(-3),
      draw_at: iso(-2),
      gift_exchange_at: iso(14),
      reveal_at: iso(18),
      timezone: "Africa/Lagos",
      status: "MYSTERY_PERIOD",
      visibility: "INVITE_ONLY",
      delivery_method: "HYBRID",
      configuration: {
        anonymous_messaging: true,
        gift_discovery: true,
        wishlist: true,
        clues: true,
        guess_your_santa: true,
        daily_challenges: true,
        leaderboard: true,
        event_memories: true,
        group_reveal: true,
        reveal_mode: "INDIVIDUAL",
        prevent_reciprocal: true,
        min_participants: 3,
        organisation_name: "Studio North",
        additional_instructions:
          "Please avoid strong perfumes and include a handwritten mystery note!",
        clue_count: 3,
        clue_release_mode: "MANUAL",
      },
      created_at: iso(-12),
      updated_at: iso(-2),
    },
    {
      id: event2Id,
      owner_id: "prof-rohan",
      name: "Bengaluru & Friends Cozy Exchange",
      description:
        "Friends across cities swapping thoughtful gifts under ₹2,500. Complete your vibe cards before registration closes!",
      cover_image_url: null,
      event_type: "SECRET_SANTA",
      theme: "secretly-yours",
      currency_code: "INR",
      minimum_budget: 1000,
      maximum_budget: 2500,
      registration_deadline: iso(5),
      draw_at: iso(6),
      gift_exchange_at: iso(20),
      reveal_at: iso(22),
      timezone: "Asia/Kolkata",
      status: "REGISTRATION_OPEN",
      visibility: "INVITE_ONLY",
      delivery_method: "REMOTE",
      configuration: {
        anonymous_messaging: true,
        gift_discovery: true,
        wishlist: true,
        clues: true,
        guess_your_santa: true,
        daily_challenges: true,
        leaderboard: true,
        event_memories: true,
        group_reveal: true,
        reveal_mode: "INDIVIDUAL",
        prevent_reciprocal: true,
        min_participants: 3,
        organisation_name: "Weekend Crew",
        additional_instructions: "Remote courier delivery — double-check shipping preferences via anonymous chat.",
        clue_count: 3,
        clue_release_mode: "MANUAL",
      },
      created_at: iso(-5),
      updated_at: iso(-1),
    },
  ];

  const event_members: EventMember[] = [
    // Event 1 members (5 members)
    { id: "mem-1-amara", event_id: event1Id, user_id: "prof-amara", role: "ORGANISER", membership_status: "CONFIRMED", joined_at: iso(-12), confirmed_at: iso(-12), discovery_completed: true, created_at: iso(-12), updated_at: iso(-2) },
    { id: "mem-1-rohan", event_id: event1Id, user_id: "prof-rohan", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-11), confirmed_at: iso(-11), discovery_completed: true, created_at: iso(-11), updated_at: iso(-2) },
    { id: "mem-1-clara", event_id: event1Id, user_id: "prof-clara", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-10), confirmed_at: iso(-10), discovery_completed: true, created_at: iso(-10), updated_at: iso(-2) },
    { id: "mem-1-tunde", event_id: event1Id, user_id: "prof-tunde", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-9), confirmed_at: iso(-9), discovery_completed: true, created_at: iso(-9), updated_at: iso(-2) },
    { id: "mem-1-maya", event_id: event1Id, user_id: "prof-maya", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-8), confirmed_at: iso(-8), discovery_completed: false, created_at: iso(-8), updated_at: iso(-2) },
    // Event 2 members (4 members)
    { id: "mem-2-rohan", event_id: event2Id, user_id: "prof-rohan", role: "ORGANISER", membership_status: "CONFIRMED", joined_at: iso(-5), confirmed_at: iso(-5), discovery_completed: true, created_at: iso(-5), updated_at: iso(-1) },
    { id: "mem-2-amara", event_id: event2Id, user_id: "prof-amara", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-4), confirmed_at: iso(-4), discovery_completed: true, created_at: iso(-4), updated_at: iso(-1) },
    { id: "mem-2-clara", event_id: event2Id, user_id: "prof-clara", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-3), confirmed_at: iso(-3), discovery_completed: true, created_at: iso(-3), updated_at: iso(-1) },
    { id: "mem-2-maya", event_id: event2Id, user_id: "prof-maya", role: "PARTICIPANT", membership_status: "CONFIRMED", joined_at: iso(-2), confirmed_at: iso(-2), discovery_completed: false, created_at: iso(-2), updated_at: iso(-1) },
  ];

  const event_invitations: EventInvitation[] = [
    {
      id: "inv-studio-1",
      event_id: event1Id,
      token_hash: hashToken(DEMO_INVITE_TOKEN_STUDIO),
      join_code_hash: hashToken(DEMO_JOIN_CODE_STUDIO),
      created_by: "prof-amara",
      expires_at: iso(30),
      revoked_at: null,
      maximum_uses: 50,
      usage_count: 4,
      created_at: iso(-12),
    },
    {
      id: "inv-open-1",
      event_id: event2Id,
      token_hash: hashToken(DEMO_INVITE_TOKEN_OPEN),
      join_code_hash: hashToken(DEMO_JOIN_CODE_OPEN),
      created_by: "prof-rohan",
      expires_at: iso(25),
      revoked_at: null,
      maximum_uses: 50,
      usage_count: 3,
      created_at: iso(-5),
    },
  ];

  const drawVersion1Id = "draw-v1-studio";
  const draw_versions: DrawVersion[] = [
    {
      id: drawVersion1Id,
      event_id: event1Id,
      version_number: 1,
      status: "PUBLISHED",
      created_by: "prof-amara",
      created_at: iso(-2),
      published_at: iso(-2),
      invalidated_at: null,
    },
  ];

  // 5-cycle derangement (no self-assignment, no reciprocal pairs):
  // Amara -> Rohan -> Clara -> Tunde -> Maya -> Amara
  const assignments: Assignment[] = [
    { id: "asgn-1", event_id: event1Id, draw_version_id: drawVersion1Id, santa_member_id: "mem-1-amara", recipient_member_id: "mem-1-rohan", first_viewed_at: iso(-1), created_at: iso(-2) },
    { id: "asgn-2", event_id: event1Id, draw_version_id: drawVersion1Id, santa_member_id: "mem-1-rohan", recipient_member_id: "mem-1-clara", first_viewed_at: iso(-1), created_at: iso(-2) },
    { id: "asgn-3", event_id: event1Id, draw_version_id: drawVersion1Id, santa_member_id: "mem-1-clara", recipient_member_id: "mem-1-tunde", first_viewed_at: iso(-1), created_at: iso(-2) },
    { id: "asgn-4", event_id: event1Id, draw_version_id: drawVersion1Id, santa_member_id: "mem-1-tunde", recipient_member_id: "mem-1-maya", first_viewed_at: null, created_at: iso(-2) },
    { id: "asgn-5", event_id: event1Id, draw_version_id: drawVersion1Id, santa_member_id: "mem-1-maya", recipient_member_id: "mem-1-amara", first_viewed_at: iso(-1), created_at: iso(-2) },
  ];

  const conversations: Conversation[] = assignments.map((a, idx) => ({
    id: `conv-${idx + 1}`,
    event_id: event1Id,
    assignment_id: a.id,
    status: "ACTIVE",
    created_at: iso(-2),
  }));

  const conversation_members: ConversationMember[] = assignments.flatMap((a, idx) => [
    {
      id: `cm-${idx + 1}-s`,
      conversation_id: `conv-${idx + 1}`,
      event_member_id: a.santa_member_id,
      anonymous_identifier: `Secret Santa #${1040 + idx * 17}`,
      conversation_role: "SANTA" as const,
    },
    {
      id: `cm-${idx + 1}-r`,
      conversation_id: `conv-${idx + 1}`,
      event_member_id: a.recipient_member_id,
      anonymous_identifier: `Gift Recipient #${2080 + idx * 13}`,
      conversation_role: "RECIPIENT" as const,
    },
  ]);

  const messages: MessageRecord[] = [
    {
      id: "msg-1",
      conversation_id: "conv-1",
      sender_member_id: "mem-1-amara",
      body: "Ho ho hello! Quick question: do you prefer whole-bean specialty coffee or a travel tumbler for your morning commute?",
      message_type: "TEXT",
      created_at: iso(-1),
      edited_at: null,
      deleted_at: null,
      moderation_status: "VISIBLE",
    },
    {
      id: "msg-2",
      conversation_id: "conv-1",
      sender_member_id: "mem-1-rohan",
      body: "Oh!! Whole-bean medium roast coffee always wins — I grind fresh every morning!",
      message_type: "TEXT",
      created_at: iso(-0.8),
      edited_at: null,
      deleted_at: null,
      moderation_status: "VISIBLE",
    },
    {
      id: "msg-3",
      conversation_id: "conv-5",
      sender_member_id: "mem-1-maya",
      body: "Hey there! Are you more into linen notebooks or scented soy candles this winter?",
      message_type: "TEXT",
      created_at: iso(-0.5),
      edited_at: null,
      deleted_at: null,
      moderation_status: "VISIBLE",
    },
  ];

  const gift_progress: GiftProgress[] = [
    { id: "gp-1", assignment_id: "asgn-1", status: "GIFT_SELECTED", updated_at: iso(-0.5) },
    { id: "gp-2", assignment_id: "asgn-2", status: "EXPLORING_IDEAS", updated_at: iso(-1) },
    { id: "gp-3", assignment_id: "asgn-3", status: "GIFT_PURCHASED", updated_at: iso(-0.3) },
    { id: "gp-4", assignment_id: "asgn-4", status: "NOT_STARTED", updated_at: iso(-2) },
    { id: "gp-5", assignment_id: "asgn-5", status: "GIFT_PREPARED", updated_at: iso(-0.2) },
  ];

  const user_preferences: UserPreference[] = [
    // Rohan's preferences (Amara's recipient!)
    { id: "up-r-1", user_id: "prof-rohan", discovery_card_id: "20000000-0000-4000-8000-000000000002", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-10), updated_at: iso(-10) },
    { id: "up-r-2", user_id: "prof-rohan", discovery_card_id: "20000000-0000-4000-8000-000000000003", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-10), updated_at: iso(-10) },
    { id: "up-r-3", user_id: "prof-rohan", discovery_card_id: "20000000-0000-4000-8000-000000000005", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-10), updated_at: iso(-10) },
    { id: "up-r-4", user_id: "prof-rohan", discovery_card_id: "20000000-0000-4000-8000-000000000001", preference_strength: "LIKE", visibility: "ASSIGNED_SANTA", created_at: iso(-10), updated_at: iso(-10) },
    { id: "up-r-5", user_id: "prof-rohan", discovery_card_id: "20000000-0000-4000-8000-000000000014", preference_strength: "NOT_FOR_ME", visibility: "ASSIGNED_SANTA", created_at: iso(-10), updated_at: iso(-10) },
    // Amara's preferences
    { id: "up-a-1", user_id: "prof-amara", discovery_card_id: "20000000-0000-4000-8000-000000000010", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-11), updated_at: iso(-11) },
    { id: "up-a-2", user_id: "prof-amara", discovery_card_id: "20000000-0000-4000-8000-000000000002", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-11), updated_at: iso(-11) },
    { id: "up-a-3", user_id: "prof-amara", discovery_card_id: "20000000-0000-4000-8000-000000000004", preference_strength: "LIKE", visibility: "ASSIGNED_SANTA", created_at: iso(-11), updated_at: iso(-11) },
    // Clara's preferences
    { id: "up-c-1", user_id: "prof-clara", discovery_card_id: "20000000-0000-4000-8000-000000000013", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-9), updated_at: iso(-9) },
    { id: "up-c-2", user_id: "prof-clara", discovery_card_id: "20000000-0000-4000-8000-000000000016", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-9), updated_at: iso(-9) },
    { id: "up-c-3", user_id: "prof-clara", discovery_card_id: "20000000-0000-4000-8000-000000000004", preference_strength: "LOVE", visibility: "ASSIGNED_SANTA", created_at: iso(-9), updated_at: iso(-9) },
  ];

  const gift_personalities: GiftPersonality[] = [
    {
      id: "pers-amara",
      user_id: "prof-amara",
      personality_type: "The Creative Soul",
      preference_summary: "Drawn to expressive design, tactile stationery, coffee rituals, and warm spaces.",
      generated_at: iso(-11),
      version: 1,
    },
    {
      id: "pers-rohan",
      user_id: "prof-rohan",
      personality_type: "The Explorer",
      preference_summary: "Loves specialty coffee, great books, and smart weekend travel companions.",
      generated_at: iso(-10),
      version: 1,
    },
    {
      id: "pers-clara",
      user_id: "prof-clara",
      personality_type: "The Cozy Collector",
      preference_summary: "Finds joy in indoor greenery, vinyl records, and warm ceramic decor.",
      generated_at: iso(-9),
      version: 1,
    },
  ];

  const wishlist_items: WishlistItem[] = [
    {
      id: "wish-r-1",
      user_id: "prof-rohan",
      category_id: "10000000-0000-4000-8000-000000000003",
      item_name: "Single-origin Ethiopian whole-bean coffee (500g)",
      description: "Light to medium roast, floral or fruity tasting notes.",
      image_url: null,
      product_url: null,
      estimated_price: 22000,
      currency_code: "NGN",
      priority: 1,
      quantity: 1,
      notes: "Whole bean preferred over pre-ground!",
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-9),
      updated_at: iso(-9),
    },
    {
      id: "wish-r-2",
      user_id: "prof-rohan",
      category_id: "10000000-0000-4000-8000-000000000005",
      item_name: "Compression packing cubes (Forest Green or Navy)",
      description: "Lightweight nylon set for carry-on weekend trips.",
      image_url: null,
      product_url: null,
      estimated_price: 28000,
      currency_code: "NGN",
      priority: 2,
      quantity: 1,
      notes: null,
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-9),
      updated_at: iso(-9),
    },
    {
      id: "wish-r-private",
      user_id: "prof-rohan",
      category_id: "10000000-0000-4000-8000-000000000001",
      item_name: "Private future upgrade: Mirror-less camera lens",
      description: "Personal savings goal — kept hidden from Santa.",
      image_url: null,
      product_url: null,
      estimated_price: 450000,
      currency_code: "NGN",
      priority: 3,
      quantity: 1,
      notes: null,
      visibility: "ONLY_ME",
      created_at: iso(-9),
      updated_at: iso(-9),
    },
    {
      id: "wish-a-1",
      user_id: "prof-amara",
      category_id: "10000000-0000-4000-8000-000000000010",
      item_name: "Linen dot-grid A5 notebook (Cream paper)",
      description: "120gsm fountain-pen friendly pages.",
      image_url: null,
      product_url: null,
      estimated_price: 18000,
      currency_code: "NGN",
      priority: 1,
      quantity: 1,
      notes: "Warm beige, forest green, or terracotta covers!",
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-10),
      updated_at: iso(-10),
    },
  ];

  const gift_constraints: GiftConstraint[] = [
    {
      id: "gc-r-1",
      user_id: "prof-rohan",
      constraint_type: "DO_NOT_WANT",
      description: "Strong fragrances or colognes",
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-9),
    },
    {
      id: "gc-r-2",
      user_id: "prof-rohan",
      constraint_type: "FAVOURITE_COLOUR",
      description: "Forest green, charcoal, and warm sand",
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-9),
    },
    {
      id: "gc-a-1",
      user_id: "prof-amara",
      constraint_type: "DO_NOT_WANT",
      description: "Generic mugs (already have 14!)",
      visibility: "ASSIGNED_SANTA",
      created_at: iso(-10),
    },
  ];

  const clues: ClueRecord[] = [
    {
      id: "clue-1",
      event_id: event1Id,
      assignment_id: "asgn-5", // Maya -> Amara (so Amara sees this clue from her Santa!)
      clue_text: "I always have a camera or sketchbook within arm's reach.",
      release_at: iso(-1),
      created_at: iso(-1),
      released_at: iso(-1),
    },
    {
      id: "clue-2",
      event_id: event1Id,
      assignment_id: "asgn-1", // Amara -> Rohan
      clue_text: "We live in different time zones, and I also start my day with coffee.",
      release_at: iso(-0.5),
      created_at: iso(-0.5),
      released_at: iso(-0.5),
    },
  ];

  const challenges: ChallengeRecord[] = DEFAULT_DAILY_CHALLENGES.map((c, idx) => ({
    id: `chal-studio-${idx + 1}`,
    event_id: event1Id,
    title: c.title,
    description: c.description,
    challenge_type: c.challenge_type,
    starts_at: iso(-2 + idx),
    ends_at: iso(14),
    points: c.points,
    status: idx <= 2 ? "ACTIVE" : "SCHEDULED",
  }));

  const challenge_completions: ChallengeCompletion[] = [
    {
      id: "cc-1",
      challenge_id: "chal-studio-1",
      participant_member_id: "mem-1-amara",
      response: "Warm, tactile, intentional.",
      completion_status: "COMPLETED",
      completed_at: iso(-1),
    },
    {
      id: "cc-2",
      challenge_id: "chal-studio-1",
      participant_member_id: "mem-1-rohan",
      response: "Aromatic, curious, practical.",
      completion_status: "COMPLETED",
      completed_at: iso(-0.9),
    },
  ];

  const points_ledger: PointsLedgerEntry[] = [
    { id: "pts-1", event_id: event1Id, participant_member_id: "mem-1-amara", activity_type: "COMPLETE_PROFILE", reference_id: "profile", points: 10, created_at: iso(-12) },
    { id: "pts-2", event_id: event1Id, participant_member_id: "mem-1-amara", activity_type: "COMPLETE_DISCOVERY", reference_id: "discovery", points: 20, created_at: iso(-11) },
    { id: "pts-3", event_id: event1Id, participant_member_id: "mem-1-amara", activity_type: "COMPLETE_DAILY_CHALLENGE", reference_id: "chal-studio-1", points: 10, created_at: iso(-1) },
    { id: "pts-4", event_id: event1Id, participant_member_id: "mem-1-rohan", activity_type: "COMPLETE_PROFILE", reference_id: "profile", points: 10, created_at: iso(-11) },
    { id: "pts-5", event_id: event1Id, participant_member_id: "mem-1-rohan", activity_type: "COMPLETE_DISCOVERY", reference_id: "discovery", points: 20, created_at: iso(-10) },
    { id: "pts-6", event_id: event1Id, participant_member_id: "mem-1-rohan", activity_type: "CREATE_WISHLIST", reference_id: "wishlist", points: 10, created_at: iso(-9) },
    { id: "pts-7", event_id: event1Id, participant_member_id: "mem-1-rohan", activity_type: "COMPLETE_DAILY_CHALLENGE", reference_id: "chal-studio-1", points: 10, created_at: iso(-0.9) },
    { id: "pts-8", event_id: event1Id, participant_member_id: "mem-1-clara", activity_type: "COMPLETE_DISCOVERY", reference_id: "discovery", points: 20, created_at: iso(-9) },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: "notif-1",
      user_id: "prof-amara",
      event_id: event1Id,
      notification_type: "ANONYMOUS_MESSAGE",
      title: "New message from your Secret Santa",
      body: "Your Secret Santa just sent you a mysterious question!",
      deep_link: `/events/${event1Id}/chat?tab=santa`,
      read_at: null,
      created_at: iso(-0.5),
    },
    {
      id: "notif-2",
      user_id: "prof-amara",
      event_id: event1Id,
      notification_type: "CLUE_RELEASED",
      title: "A new mystery clue appeared",
      body: "Your Santa dropped clue #1. Head to Mystery Investigation to inspect it!",
      deep_link: `/events/${event1Id}/mystery`,
      read_at: null,
      created_at: iso(-1),
    },
    {
      id: "notif-3",
      user_id: "prof-rohan",
      event_id: event1Id,
      notification_type: "DRAW_COMPLETED",
      title: "Your Secret Mission is sealed!",
      body: "The draw for Studio Creatives — Secretly Yours is complete. Tap to open your envelope.",
      deep_link: `/events/${event1Id}/mission`,
      read_at: null,
      created_at: iso(-2),
    },
  ];

  const event_announcements: EventAnnouncement[] = [
    {
      id: "ann-1",
      event_id: event1Id,
      created_by: "prof-amara",
      title: "Draw is live — check your Secret Mission!",
      body: "Everyone has been matched! Open your envelope under Secret, ask anonymous questions, and keep your budget between ₦20,000 and ₦35,000.",
      created_at: iso(-2),
    },
  ];

  const platform_roles: PlatformRole[] = [
    {
      id: "role-admin-amara",
      user_id: "prof-amara",
      role: "PLATFORM_ADMIN",
      granted_by: null,
      granted_at: iso(-12),
      revoked_at: null,
    },
  ];

  const audit_logs: AuditLogEntry[] = [
    {
      id: "audit-1",
      actor_id: "prof-amara",
      event_id: event1Id,
      action: "DRAW_PUBLISHED",
      resource_type: "draw_versions",
      resource_id: drawVersion1Id,
      metadata: { version_number: 1, participant_count: 5 },
      timestamp: iso(-2),
    },
  ];

  return {
    profiles,
    events,
    event_members,
    event_invitations,
    matching_exclusions: [],
    draw_versions,
    assignments,
    gift_categories: structuredClone(SEED_GIFT_CATEGORIES),
    discovery_cards: structuredClone(SEED_DISCOVERY_CARDS),
    user_preferences,
    gift_personalities,
    wishlist_items,
    gift_constraints,
    conversations,
    conversation_members,
    messages,
    message_read_receipts: [],
    clues,
    santa_guesses: [],
    gift_progress,
    challenges,
    challenge_completions,
    points_ledger,
    notifications,
    push_subscriptions: [],
    event_memories: [],
    appreciation_messages: [],
    event_announcements,
    abuse_reports: [],
    audit_logs,
    platform_roles,
    feature_flags: structuredClone(SEED_FEATURE_FLAGS),
  };
}


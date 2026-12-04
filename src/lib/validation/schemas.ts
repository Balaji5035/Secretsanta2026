import { z } from "zod";

export const profileUpdateSchema = z.object({
  display_name: z.string().min(1).max(80).optional(),
  nickname: z.string().max(40).nullable().optional(),
  bio: z.string().max(300).nullable().optional(),
  avatar_url: z.string().max(500).nullable().optional(),
  country_code: z.string().length(2).toUpperCase().nullable().optional(),
  currency_code: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  timezone: z.string().min(1).max(80).optional(),
  onboarding_completed: z.boolean().optional(),
  privacy_settings: z
    .object({
      show_avatar_to_circle: z.boolean().optional(),
      show_wishlist_to_santa: z.boolean().optional(),
      allow_group_reveal_graph: z.boolean().optional(),
      allow_leaderboard: z.boolean().optional(),
      email_notifications: z.boolean().optional(),
      push_notifications: z.boolean().optional(),
    })
    .optional(),
});

export const createEventSchema = z
  .object({
    name: z.string().min(2).max(120),
    description: z.string().max(1000).optional().default(""),
    cover_image_url: z.string().max(500).nullable().optional(),
    event_type: z
      .enum([
        "SECRET_SANTA",
        "BIRTHDAY",
        "ANNIVERSARY",
        "WEDDING",
        "GROUP_GIFT",
        "FESTIVAL_GIFTING",
        "COLLABORATIVE_SHOPPING",
      ])
      .optional()
      .default("SECRET_SANTA"),
    theme: z.string().min(1).max(60).optional().default("secretly-yours"),
    currency_code: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .default("USD"),
    minimum_budget: z.number().min(0).max(100000000),
    maximum_budget: z.number().min(0).max(100000000),
    registration_deadline: z.string().datetime(),
    draw_at: z.string().datetime(),
    gift_exchange_at: z.string().datetime(),
    reveal_at: z.string().datetime(),
    timezone: z.string().min(1).max(80).default("UTC"),
    visibility: z.enum(["PRIVATE", "INVITE_ONLY"]).default("INVITE_ONLY"),
    delivery_method: z.enum(["PHYSICAL", "REMOTE", "HYBRID"]).default("HYBRID"),
    configuration: z
      .object({
        anonymous_messaging: z.boolean().default(true),
        gift_discovery: z.boolean().default(true),
        wishlist: z.boolean().default(true),
        clues: z.boolean().default(true),
        guess_your_santa: z.boolean().default(true),
        daily_challenges: z.boolean().default(true),
        leaderboard: z.boolean().default(true),
        event_memories: z.boolean().default(true),
        group_reveal: z.boolean().default(true),
        reveal_mode: z.enum(["INDIVIDUAL", "GROUP", "SEQUENTIAL"]).default("INDIVIDUAL"),
        prevent_reciprocal: z.boolean().default(true),
        min_participants: z.number().int().min(3).max(50).default(3),
        organisation_name: z.string().max(120).optional().default(""),
        additional_instructions: z.string().max(600).optional().default(""),
        clue_count: z.number().int().min(1).max(10).default(3),
        clue_release_mode: z.enum(["MANUAL", "AUTOMATIC"]).default("MANUAL"),
      })
      .optional(),
  })
  .refine((d) => d.maximum_budget >= d.minimum_budget, {
    message: "Maximum budget must be greater than or equal to minimum budget.",
    path: ["maximum_budget"],
  });

export const updateEventSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  currency_code: z.string().regex(/^[A-Z]{3}$/).optional(),
  minimum_budget: z.number().min(0).optional(),
  maximum_budget: z.number().min(0).optional(),
  registration_deadline: z.string().datetime().optional(),
  draw_at: z.string().datetime().optional(),
  gift_exchange_at: z.string().datetime().optional(),
  reveal_at: z.string().datetime().optional(),
  delivery_method: z.enum(["PHYSICAL", "REMOTE", "HYBRID"]).optional(),
  status: z
    .enum([
      "DRAFT",
      "REGISTRATION_OPEN",
      "REGISTRATION_CLOSED",
      "DRAW_COMPLETED",
      "MYSTERY_PERIOD",
      "GIFT_EXCHANGE",
      "REVEALED",
      "COMPLETED",
      "ARCHIVED",
      "CANCELLED",
    ])
    .optional(),
  configuration: z
    .object({
      anonymous_messaging: z.boolean().optional(),
      gift_discovery: z.boolean().optional(),
      wishlist: z.boolean().optional(),
      clues: z.boolean().optional(),
      guess_your_santa: z.boolean().optional(),
      daily_challenges: z.boolean().optional(),
      leaderboard: z.boolean().optional(),
      event_memories: z.boolean().optional(),
      group_reveal: z.boolean().optional(),
      reveal_mode: z.enum(["INDIVIDUAL", "GROUP", "SEQUENTIAL"]).optional(),
      prevent_reciprocal: z.boolean().optional(),
      min_participants: z.number().int().min(3).max(50).optional(),
      organisation_name: z.string().max(120).optional(),
      additional_instructions: z.string().max(600).optional(),
      clue_count: z.number().int().min(1).max(10).optional(),
      clue_release_mode: z.enum(["MANUAL", "AUTOMATIC"]).optional(),
      exclude_organiser_from_draw: z.boolean().optional(),
      admin_can_view_matches: z.boolean().optional(),
    })
    .strict()
    .optional(),
});

export const preferenceSaveSchema = z.object({
  discovery_card_id: z.string().min(1),
  preference_strength: z.enum(["LOVE", "LIKE", "NOT_FOR_ME", "SKIP"]),
  visibility: z
    .enum(["ONLY_ME", "ASSIGNED_SANTA", "EVENT_PARTICIPANTS"])
    .optional()
    .default("ASSIGNED_SANTA"),
});

export const wishlistItemSchema = z.object({
  category_id: z.string().nullable().optional(),
  item_name: z.string().min(1).max(160),
  description: z.string().max(500).nullable().optional(),
  image_url: z.string().max(500).nullable().optional(),
  product_url: z.string().max(600).nullable().optional(),
  estimated_price: z.number().min(0).nullable().optional(),
  currency_code: z.string().regex(/^[A-Z]{3}$/).default("USD"),
  priority: z.number().int().min(1).max(100).default(1),
  quantity: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(300).nullable().optional(),
  visibility: z
    .enum(["ONLY_ME", "ASSIGNED_SANTA", "EVENT_PARTICIPANTS"])
    .default("ASSIGNED_SANTA"),
});

export const giftConstraintSchema = z.object({
  constraint_type: z.enum([
    "DO_NOT_WANT",
    "ALREADY_OWN",
    "FAVOURITE_COLOUR",
    "FAVOURITE_BRAND",
    "CLOTHING_SIZE",
    "DIETARY",
    "NOTE",
  ]),
  description: z.string().min(1).max(240),
  visibility: z
    .enum(["ONLY_ME", "ASSIGNED_SANTA", "EVENT_PARTICIPANTS"])
    .default("ASSIGNED_SANTA"),
});

export const sendMessageSchema = z.object({
  body: z.string().min(1).max(1500),
});

export const clueSchema = z.object({
  clue_text: z.string().min(3).max(280),
  release_at: z.string().datetime().optional(),
  release_now: z.boolean().optional().default(true),
});

export const guessSchema = z.object({
  guessed_member_id: z.string().min(1),
  confidence_score: z.number().int().min(1).max(100).nullable().optional(),
  lock: z.boolean().optional().default(false),
});

export const giftProgressSchema = z.object({
  status: z.enum([
    "NOT_STARTED",
    "EXPLORING_IDEAS",
    "GIFT_SELECTED",
    "GIFT_PURCHASED",
    "GIFT_PREPARED",
    "READY_FOR_EXCHANGE",
    "GIFT_DELIVERED",
  ]),
});

export const exclusionSchema = z.object({
  giver_member_id: z.string().min(1),
  excluded_recipient_member_id: z.string().min(1),
  bidirectional: z.boolean().optional().default(false),
});

export const announcementSchema = z.object({
  title: z.string().min(1).max(140),
  body: z.string().min(1).max(1200),
});

export const challengeCompletionSchema = z.object({
  response: z.string().max(500).optional().default(""),
});

export const appreciationSchema = z.object({
  message: z.string().min(1).max(800),
  visibility: z.enum(["PRIVATE_TO_SANTA", "EVENT_CIRCLE"]).default("PRIVATE_TO_SANTA"),
});

export const memorySchema = z.object({
  image_data_url: z.string().min(20).max(7_000_000),
  caption: z.string().max(400).optional().default(""),
  visibility: z.enum(["EVENT_ONLY", "PRIVATE"]).default("EVENT_ONLY"),
});

export const abuseReportSchema = z.object({
  event_id: z.string().nullable().optional(),
  content_type: z.enum(["MESSAGE", "MEMORY", "PROFILE", "CLUE", "OTHER"]),
  content_reference_id: z.string().min(1),
  reason: z.string().min(3).max(500),
});


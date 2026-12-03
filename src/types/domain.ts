// ============================================================================
// Likewise — Secretly Yours: Core Domain Types (Strict TypeScript)
// ============================================================================

export type EventType =
  | "SECRET_SANTA"
  | "BIRTHDAY"
  | "ANNIVERSARY"
  | "WEDDING"
  | "GROUP_GIFT"
  | "FESTIVAL_GIFTING"
  | "COLLABORATIVE_SHOPPING";

export type EventStatus =
  | "DRAFT"
  | "REGISTRATION_OPEN"
  | "REGISTRATION_CLOSED"
  | "DRAW_COMPLETED"
  | "MYSTERY_PERIOD"
  | "GIFT_EXCHANGE"
  | "REVEALED"
  | "COMPLETED"
  | "ARCHIVED"
  | "CANCELLED";

export type EventMemberRole = "ORGANISER" | "PARTICIPANT";
export type MembershipStatus = "INVITED" | "JOINED" | "CONFIRMED" | "REMOVED" | "LEFT";
export type DrawVersionStatus = "DRAFT" | "PUBLISHED" | "INVALIDATED";
export type PreferenceStrength = "LOVE" | "LIKE" | "NOT_FOR_ME" | "SKIP";
export type VisibilityScope = "ONLY_ME" | "ASSIGNED_SANTA" | "EVENT_PARTICIPANTS";
export type ConversationStatus = "ACTIVE" | "CLOSED" | "INVALIDATED";
export type ConversationRole = "SANTA" | "RECIPIENT";
export type RevealMode = "INDIVIDUAL" | "GROUP" | "SEQUENTIAL";
export type DeliveryMethod = "PHYSICAL" | "REMOTE" | "HYBRID";

export type GiftProgressStatus =
  | "NOT_STARTED"
  | "EXPLORING_IDEAS"
  | "GIFT_SELECTED"
  | "GIFT_PURCHASED"
  | "GIFT_PREPARED"
  | "READY_FOR_EXCHANGE"
  | "GIFT_DELIVERED";

export type GiftConstraintType =
  | "DO_NOT_WANT"
  | "ALREADY_OWN"
  | "FAVOURITE_COLOUR"
  | "FAVOURITE_BRAND"
  | "CLOTHING_SIZE"
  | "DIETARY"
  | "NOTE";

export type AbuseReportStatus = "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";
export type PlatformRoleType = "PLATFORM_ADMIN" | "MODERATOR" | "SUPPORT";

export interface PrivacySettings {
  show_avatar_to_circle: boolean;
  show_wishlist_to_santa: boolean;
  allow_group_reveal_graph: boolean;
  allow_leaderboard: boolean;
  email_notifications: boolean;
  push_notifications: boolean;
}

export interface Profile {
  id: string;
  auth_user_id: string;
  username?: string;
  email?: string;
  dev_password_hash?: string;
  display_name: string;
  avatar_url: string | null;
  nickname: string | null;
  bio: string | null;
  country_code: string | null;
  currency_code: string;
  timezone: string;
  privacy_settings: PrivacySettings;
  onboarding_completed: boolean;
  is_suspended?: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventConfiguration {
  anonymous_messaging: boolean;
  gift_discovery: boolean;
  wishlist: boolean;
  clues: boolean;
  guess_your_santa: boolean;
  daily_challenges: boolean;
  leaderboard: boolean;
  event_memories: boolean;
  group_reveal: boolean;
  reveal_mode: RevealMode;
  prevent_reciprocal: boolean;
  min_participants: number;
  organisation_name?: string;
  additional_instructions?: string;
  clue_count: number;
  clue_release_mode: "MANUAL" | "AUTOMATIC";
  exclude_organiser_from_draw?: boolean;
  admin_can_view_matches?: boolean;
}

export interface EventRecord {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  cover_image_url: string | null;
  event_type: EventType;
  theme: string;
  currency_code: string;
  minimum_budget: number;
  maximum_budget: number;
  registration_deadline: string;
  draw_at: string;
  gift_exchange_at: string;
  reveal_at: string;
  timezone: string;
  status: EventStatus;
  visibility: "PRIVATE" | "INVITE_ONLY";
  delivery_method: DeliveryMethod;
  configuration: EventConfiguration;
  created_at: string;
  updated_at: string;
}

export interface EventMember {
  id: string;
  event_id: string;
  user_id: string;
  role: EventMemberRole;
  membership_status: MembershipStatus;
  joined_at: string;
  confirmed_at: string | null;
  discovery_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventInvitation {
  id: string;
  event_id: string;
  token_hash: string;
  join_code_hash: string;
  created_by: string;
  expires_at: string;
  revoked_at: string | null;
  maximum_uses: number | null;
  usage_count: number;
  created_at: string;
}

export interface MatchingExclusion {
  id: string;
  event_id: string;
  giver_member_id: string;
  excluded_recipient_member_id: string;
  created_by: string;
  created_at: string;
}

export interface DrawVersion {
  id: string;
  event_id: string;
  version_number: number;
  status: DrawVersionStatus;
  created_by: string;
  created_at: string;
  published_at: string | null;
  invalidated_at: string | null;
}

export interface Assignment {
  id: string;
  event_id: string;
  draw_version_id: string;
  santa_member_id: string;
  recipient_member_id: string;
  first_viewed_at: string | null;
  created_at: string;
}

export interface GiftCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  image_url: string | null;
  active: boolean;
  sort_order: number;
}

export interface DiscoveryCard {
  id: string;
  category_id: string;
  title: string;
  description: string;
  image_url: string | null;
  active: boolean;
  sort_order: number;
}

export interface UserPreference {
  id: string;
  user_id: string;
  discovery_card_id: string;
  preference_strength: PreferenceStrength;
  visibility: VisibilityScope;
  created_at: string;
  updated_at: string;
}

export interface GiftPersonality {
  id: string;
  user_id: string;
  personality_type: string;
  preference_summary: string;
  generated_at: string;
  version: number;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  category_id: string | null;
  item_name: string;
  description: string | null;
  image_url: string | null;
  product_url: string | null;
  estimated_price: number | null;
  currency_code: string;
  priority: number;
  quantity: number;
  notes: string | null;
  visibility: VisibilityScope;
  created_at: string;
  updated_at: string;
}

export interface GiftConstraint {
  id: string;
  user_id: string;
  constraint_type: GiftConstraintType;
  description: string;
  visibility: VisibilityScope;
  created_at: string;
}

export interface Conversation {
  id: string;
  event_id: string;
  assignment_id: string;
  status: ConversationStatus;
  created_at: string;
}

export interface ConversationMember {
  id: string;
  conversation_id: string;
  event_member_id: string;
  anonymous_identifier: string;
  conversation_role: ConversationRole;
}

export interface MessageRecord {
  id: string;
  conversation_id: string;
  sender_member_id: string;
  body: string;
  message_type: "TEXT" | "SYSTEM";
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  moderation_status: "VISIBLE" | "FLAGGED" | "HIDDEN";
}

export interface SafeMessageDTO {
  id: string;
  conversation_id: string;
  sender_alias: string;
  is_self: boolean;
  body: string;
  message_type: "TEXT" | "SYSTEM";
  created_at: string;
}

export interface MessageReadReceipt {
  id: string;
  message_id: string;
  event_member_id: string;
  read_at: string;
}

export interface ClueRecord {
  id: string;
  event_id: string;
  assignment_id: string;
  clue_text: string;
  release_at: string;
  created_at: string;
  released_at: string | null;
}

export interface SantaGuess {
  id: string;
  event_id: string;
  participant_member_id: string;
  guessed_member_id: string;
  confidence_score: number | null;
  locked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GiftProgress {
  id: string;
  assignment_id: string;
  status: GiftProgressStatus;
  updated_at: string;
}

export interface ChallengeRecord {
  id: string;
  event_id: string;
  title: string;
  description: string;
  challenge_type: string;
  starts_at: string;
  ends_at: string;
  points: number;
  status: "SCHEDULED" | "ACTIVE" | "CLOSED";
}

export interface ChallengeCompletion {
  id: string;
  challenge_id: string;
  participant_member_id: string;
  response: string | null;
  completion_status: string;
  completed_at: string;
}

export interface PointsLedgerEntry {
  id: string;
  event_id: string;
  participant_member_id: string;
  activity_type: string;
  reference_id: string;
  points: number;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  event_id: string | null;
  notification_type: string;
  title: string;
  body: string;
  deep_link: string;
  read_at: string | null;
  created_at: string;
}

export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  subscription_data: Record<string, unknown>;
  created_at: string;
  revoked_at: string | null;
}

export interface EventMemory {
  id: string;
  event_id: string;
  user_id: string;
  image_storage_path: string;
  caption: string | null;
  reactions: Record<string, string[]>;
  visibility: "EVENT_ONLY" | "PRIVATE";
  created_at: string;
}

export interface AppreciationMessage {
  id: string;
  event_id: string;
  sender_member_id: string;
  recipient_member_id: string;
  message: string;
  visibility: "PRIVATE_TO_SANTA" | "EVENT_CIRCLE";
  created_at: string;
}

export interface EventAnnouncement {
  id: string;
  event_id: string;
  created_by: string;
  title: string;
  body: string;
  created_at: string;
}

export interface AbuseReport {
  id: string;
  reported_by: string;
  event_id: string | null;
  content_type: "MESSAGE" | "MEMORY" | "PROFILE" | "CLUE" | "OTHER";
  content_reference_id: string;
  reason: string;
  status: AbuseReportStatus;
  reviewed_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor_id: string | null;
  event_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}

export interface PlatformRole {
  id: string;
  user_id: string;
  role: PlatformRoleType;
  granted_by: string | null;
  granted_at: string;
  revoked_at: string | null;
}

export interface FeatureFlag {
  id: string;
  feature_key: string;
  enabled: boolean;
  configuration: Record<string, unknown>;
  updated_at: string;
}

export interface GiftRecommendation {
  id: string;
  idea: string;
  category: string;
  estimated_budget_range: string;
  reason: string;
  matched_preference: string;
  shopping_url?: string;
}


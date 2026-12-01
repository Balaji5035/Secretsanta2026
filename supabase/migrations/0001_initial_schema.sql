-- ============================================================================
-- Likewise — Secretly Yours: Initial PostgreSQL Schema (All 32 Tables)
-- Compatible with Supabase PostgreSQL 15+
-- All timestamps stored in UTC (TIMESTAMPTZ). All currency codes ISO 4217.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.event_type_enum AS ENUM (
  'SECRET_SANTA',
  'BIRTHDAY',
  'ANNIVERSARY',
  'WEDDING',
  'GROUP_GIFT',
  'FESTIVAL_GIFTING',
  'COLLABORATIVE_SHOPPING'
);

CREATE TYPE public.event_status_enum AS ENUM (
  'DRAFT',
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'DRAW_COMPLETED',
  'MYSTERY_PERIOD',
  'GIFT_EXCHANGE',
  'REVEALED',
  'COMPLETED',
  'ARCHIVED',
  'CANCELLED'
);

CREATE TYPE public.event_member_role_enum AS ENUM ('ORGANISER', 'PARTICIPANT');
CREATE TYPE public.membership_status_enum AS ENUM ('INVITED', 'JOINED', 'CONFIRMED', 'REMOVED', 'LEFT');
CREATE TYPE public.draw_version_status_enum AS ENUM ('DRAFT', 'PUBLISHED', 'INVALIDATED');
CREATE TYPE public.preference_strength_enum AS ENUM ('LOVE', 'LIKE', 'NOT_FOR_ME', 'SKIP');
CREATE TYPE public.visibility_scope_enum AS ENUM ('ONLY_ME', 'ASSIGNED_SANTA', 'EVENT_PARTICIPANTS');
CREATE TYPE public.conversation_status_enum AS ENUM ('ACTIVE', 'CLOSED', 'INVALIDATED');
CREATE TYPE public.conversation_role_enum AS ENUM ('SANTA', 'RECIPIENT');
CREATE TYPE public.gift_progress_status_enum AS ENUM (
  'NOT_STARTED',
  'EXPLORING_IDEAS',
  'GIFT_SELECTED',
  'GIFT_PURCHASED',
  'GIFT_PREPARED',
  'READY_FOR_EXCHANGE',
  'GIFT_DELIVERED'
);
CREATE TYPE public.abuse_report_status_enum AS ENUM ('OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED');
CREATE TYPE public.platform_role_enum AS ENUM ('PLATFORM_ADMIN', 'MODERATOR', 'SUPPORT');

-- ----------------------------------------------------------------------------
-- 15.1 profiles
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE NOT NULL,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  avatar_url TEXT,
  nickname TEXT CHECK (nickname IS NULL OR char_length(nickname) <= 40),
  bio TEXT CHECK (bio IS NULL OR char_length(bio) <= 300),
  country_code CHAR(2),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency_code ~ '^[A-Z]{3}$'),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  privacy_settings JSONB NOT NULL DEFAULT '{
    "show_avatar_to_circle": true,
    "show_wishlist_to_santa": true,
    "allow_group_reveal_graph": true,
    "allow_leaderboard": true,
    "email_notifications": true,
    "push_notifications": true
  }'::jsonb,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.2 events
-- ----------------------------------------------------------------------------
CREATE TABLE public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
  cover_image_url TEXT,
  event_type public.event_type_enum NOT NULL DEFAULT 'SECRET_SANTA',
  theme TEXT NOT NULL DEFAULT 'secretly-yours',
  currency_code CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency_code ~ '^[A-Z]{3}$'),
  minimum_budget NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (minimum_budget >= 0),
  maximum_budget NUMERIC(12, 2) NOT NULL DEFAULT 50 CHECK (maximum_budget >= minimum_budget),
  registration_deadline TIMESTAMPTZ NOT NULL,
  draw_at TIMESTAMPTZ NOT NULL,
  gift_exchange_at TIMESTAMPTZ NOT NULL,
  reveal_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status public.event_status_enum NOT NULL DEFAULT 'DRAFT',
  visibility TEXT NOT NULL DEFAULT 'PRIVATE' CHECK (visibility IN ('PRIVATE', 'INVITE_ONLY')),
  delivery_method TEXT NOT NULL DEFAULT 'HYBRID' CHECK (delivery_method IN ('PHYSICAL', 'REMOTE', 'HYBRID')),
  configuration JSONB NOT NULL DEFAULT '{
    "anonymous_messaging": true,
    "gift_discovery": true,
    "wishlist": true,
    "clues": true,
    "guess_your_santa": true,
    "daily_challenges": true,
    "leaderboard": true,
    "event_memories": true,
    "group_reveal": true,
    "reveal_mode": "INDIVIDUAL",
    "prevent_reciprocal": true,
    "min_participants": 3,
    "organisation_name": "",
    "additional_instructions": "",
    "clue_count": 3,
    "clue_release_mode": "MANUAL"
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_events_owner_id ON public.events(owner_id);
CREATE INDEX idx_events_status ON public.events(status);
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.3 event_members
-- ----------------------------------------------------------------------------
CREATE TABLE public.event_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.event_member_role_enum NOT NULL DEFAULT 'PARTICIPANT',
  membership_status public.membership_status_enum NOT NULL DEFAULT 'CONFIRMED',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ DEFAULT NOW(),
  discovery_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);
CREATE INDEX idx_event_members_event_id ON public.event_members(event_id);
CREATE INDEX idx_event_members_user_id ON public.event_members(user_id);
CREATE TRIGGER trg_event_members_updated_at BEFORE UPDATE ON public.event_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.4 event_invitations (hashed tokens only — never plaintext secrets)
-- ----------------------------------------------------------------------------
CREATE TABLE public.event_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  join_code_hash TEXT UNIQUE NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  maximum_uses INTEGER CHECK (maximum_uses IS NULL OR maximum_uses > 0),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_event_invitations_event_id ON public.event_invitations(event_id);

-- ----------------------------------------------------------------------------
-- 15.5 matching_exclusions
-- ----------------------------------------------------------------------------
CREATE TABLE public.matching_exclusions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  giver_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  excluded_recipient_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (giver_member_id <> excluded_recipient_member_id),
  UNIQUE (event_id, giver_member_id, excluded_recipient_member_id)
);
CREATE INDEX idx_matching_exclusions_event_id ON public.matching_exclusions(event_id);

-- ----------------------------------------------------------------------------
-- 15.6 draw_versions
-- ----------------------------------------------------------------------------
CREATE TABLE public.draw_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  status public.draw_version_status_enum NOT NULL DEFAULT 'DRAFT',
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ,
  invalidated_at TIMESTAMPTZ,
  UNIQUE (event_id, version_number)
);
-- Enforce at most ONE published draw version per event concurrently
CREATE UNIQUE INDEX idx_draw_versions_single_published
  ON public.draw_versions(event_id)
  WHERE status = 'PUBLISHED';

-- ----------------------------------------------------------------------------
-- 15.7 assignments (RESTRICTED: zero direct client access)
-- ----------------------------------------------------------------------------
CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  draw_version_id UUID NOT NULL REFERENCES public.draw_versions(id) ON DELETE CASCADE,
  santa_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  recipient_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  first_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (santa_member_id <> recipient_member_id),
  UNIQUE (draw_version_id, santa_member_id),
  UNIQUE (draw_version_id, recipient_member_id)
);
CREATE INDEX idx_assignments_event_version ON public.assignments(event_id, draw_version_id);

-- ----------------------------------------------------------------------------
-- 15.8 gift_categories
-- ----------------------------------------------------------------------------
CREATE TABLE public.gift_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'gift',
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ----------------------------------------------------------------------------
-- 15.9 discovery_cards
-- ----------------------------------------------------------------------------
CREATE TABLE public.discovery_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.gift_categories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_discovery_cards_category ON public.discovery_cards(category_id);

-- ----------------------------------------------------------------------------
-- 15.10 user_preferences
-- ----------------------------------------------------------------------------
CREATE TABLE public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  discovery_card_id UUID NOT NULL REFERENCES public.discovery_cards(id) ON DELETE CASCADE,
  preference_strength public.preference_strength_enum NOT NULL,
  visibility public.visibility_scope_enum NOT NULL DEFAULT 'ASSIGNED_SANTA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, discovery_card_id)
);
CREATE INDEX idx_user_preferences_user_id ON public.user_preferences(user_id);
CREATE TRIGGER trg_user_preferences_updated_at BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.11 gift_personalities
-- ----------------------------------------------------------------------------
CREATE TABLE public.gift_personalities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  personality_type TEXT NOT NULL,
  preference_summary TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_gift_personalities_user ON public.gift_personalities(user_id, generated_at DESC);

-- ----------------------------------------------------------------------------
-- 15.12 wishlist_items
-- ----------------------------------------------------------------------------
CREATE TABLE public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.gift_categories(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL CHECK (char_length(item_name) BETWEEN 1 AND 160),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 500),
  image_url TEXT,
  product_url TEXT,
  estimated_price NUMERIC(12, 2) CHECK (estimated_price IS NULL OR estimated_price >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency_code ~ '^[A-Z]{3}$'),
  priority INTEGER NOT NULL DEFAULT 1 CHECK (priority BETWEEN 1 AND 100),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 99),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 300),
  visibility public.visibility_scope_enum NOT NULL DEFAULT 'ASSIGNED_SANTA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_wishlist_items_user ON public.wishlist_items(user_id, priority ASC);
CREATE TRIGGER trg_wishlist_items_updated_at BEFORE UPDATE ON public.wishlist_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.13 gift_constraints
-- ----------------------------------------------------------------------------
CREATE TABLE public.gift_constraints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  constraint_type TEXT NOT NULL CHECK (
    constraint_type IN ('DO_NOT_WANT', 'ALREADY_OWN', 'FAVOURITE_COLOUR', 'FAVOURITE_BRAND', 'CLOTHING_SIZE', 'DIETARY', 'NOTE')
  ),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 1 AND 240),
  visibility public.visibility_scope_enum NOT NULL DEFAULT 'ASSIGNED_SANTA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_gift_constraints_user ON public.gift_constraints(user_id);

-- ----------------------------------------------------------------------------
-- 15.14 conversations
-- ----------------------------------------------------------------------------
CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  assignment_id UUID UNIQUE NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  status public.conversation_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_conversations_event ON public.conversations(event_id);

-- ----------------------------------------------------------------------------
-- 15.15 conversation_members (RESTRICTED: server-only identity mapping)
-- ----------------------------------------------------------------------------
CREATE TABLE public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  event_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  anonymous_identifier TEXT NOT NULL,
  conversation_role public.conversation_role_enum NOT NULL,
  UNIQUE (conversation_id, event_member_id),
  UNIQUE (conversation_id, conversation_role)
);

-- ----------------------------------------------------------------------------
-- 15.16 messages
-- ----------------------------------------------------------------------------
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1500),
  message_type TEXT NOT NULL DEFAULT 'TEXT' CHECK (message_type IN ('TEXT', 'SYSTEM')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  edited_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  moderation_status TEXT NOT NULL DEFAULT 'VISIBLE' CHECK (moderation_status IN ('VISIBLE', 'FLAGGED', 'HIDDEN'))
);
CREATE INDEX idx_messages_conversation_created ON public.messages(conversation_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 15.17 message_read_receipts
-- ----------------------------------------------------------------------------
CREATE TABLE public.message_read_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  event_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (message_id, event_member_id)
);

-- ----------------------------------------------------------------------------
-- 15.18 clues
-- ----------------------------------------------------------------------------
CREATE TABLE public.clues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  clue_text TEXT NOT NULL CHECK (char_length(clue_text) BETWEEN 3 AND 280),
  release_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  released_at TIMESTAMPTZ
);
CREATE INDEX idx_clues_assignment ON public.clues(assignment_id, release_at);

-- ----------------------------------------------------------------------------
-- 15.19 santa_guesses
-- ----------------------------------------------------------------------------
CREATE TABLE public.santa_guesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  guessed_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  confidence_score INTEGER CHECK (confidence_score IS NULL OR confidence_score BETWEEN 1 AND 100),
  locked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (participant_member_id <> guessed_member_id),
  UNIQUE (event_id, participant_member_id)
);
CREATE TRIGGER trg_santa_guesses_updated_at BEFORE UPDATE ON public.santa_guesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15.20 gift_progress
-- ----------------------------------------------------------------------------
CREATE TABLE public.gift_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID UNIQUE NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  status public.gift_progress_status_enum NOT NULL DEFAULT 'NOT_STARTED',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 15.21 challenges
-- ----------------------------------------------------------------------------
CREATE TABLE public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  description TEXT NOT NULL,
  challenge_type TEXT NOT NULL DEFAULT 'PROMPT',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  points INTEGER NOT NULL DEFAULT 10 CHECK (points BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('SCHEDULED', 'ACTIVE', 'CLOSED'))
);
CREATE INDEX idx_challenges_event ON public.challenges(event_id, starts_at);

-- ----------------------------------------------------------------------------
-- 15.22 challenge_completions
-- ----------------------------------------------------------------------------
CREATE TABLE public.challenge_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  participant_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  response TEXT CHECK (response IS NULL OR char_length(response) <= 500),
  completion_status TEXT NOT NULL DEFAULT 'COMPLETED',
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (challenge_id, participant_member_id)
);

-- ----------------------------------------------------------------------------
-- 15.23 points_ledger (idempotent auditable ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE public.points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  points INTEGER NOT NULL CHECK (points > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, participant_member_id, activity_type, reference_id)
);
CREATE INDEX idx_points_ledger_event ON public.points_ledger(event_id, participant_member_id);

-- ----------------------------------------------------------------------------
-- 15.24 notifications
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  deep_link TEXT NOT NULL DEFAULT '/home',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 15.25 push_subscriptions
-- ----------------------------------------------------------------------------
CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  subscription_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, endpoint)
);

-- ----------------------------------------------------------------------------
-- 15.26 event_memories
-- ----------------------------------------------------------------------------
CREATE TABLE public.event_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_storage_path TEXT NOT NULL,
  caption TEXT CHECK (caption IS NULL OR char_length(caption) <= 400),
  reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
  visibility TEXT NOT NULL DEFAULT 'EVENT_ONLY' CHECK (visibility IN ('EVENT_ONLY', 'PRIVATE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_event_memories_event ON public.event_memories(event_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 15.27 appreciation_messages
-- ----------------------------------------------------------------------------
CREATE TABLE public.appreciation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  sender_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  recipient_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 800),
  visibility TEXT NOT NULL DEFAULT 'PRIVATE_TO_SANTA' CHECK (visibility IN ('PRIVATE_TO_SANTA', 'EVENT_CIRCLE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_appreciation_event ON public.appreciation_messages(event_id);

-- ----------------------------------------------------------------------------
-- 15.28 event_announcements
-- ----------------------------------------------------------------------------
CREATE TABLE public.event_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 140),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_announcements_event ON public.event_announcements(event_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 15.29 abuse_reports
-- ----------------------------------------------------------------------------
CREATE TABLE public.abuse_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reported_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('MESSAGE', 'MEMORY', 'PROFILE', 'CLUE', 'OTHER')),
  content_reference_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
  status public.abuse_report_status_enum NOT NULL DEFAULT 'OPEN',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX idx_abuse_reports_status ON public.abuse_reports(status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 15.30 audit_logs (never store message content or secrets)
-- ----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_event_time ON public.audit_logs(event_id, timestamp DESC);

-- ----------------------------------------------------------------------------
-- 15.31 platform_roles
-- ----------------------------------------------------------------------------
CREATE TABLE public.platform_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.platform_role_enum NOT NULL,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, role)
);

-- ----------------------------------------------------------------------------
-- 15.32 feature_flags
-- ----------------------------------------------------------------------------
CREATE TABLE public.feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key TEXT UNIQUE NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_feature_flags_updated_at BEFORE UPDATE ON public.feature_flags
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Retention cleanup function (BRD Section 18.7)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_expired_data()
RETURNS VOID AS $$
BEGIN
  -- Purge anonymous conversations 90 days after event completion/archiving
  DELETE FROM public.conversations c
  USING public.events e
  WHERE c.event_id = e.id
    AND e.status IN ('COMPLETED', 'ARCHIVED')
    AND e.updated_at < NOW() - INTERVAL '90 days';

  -- Purge audit logs older than 90 days
  DELETE FROM public.audit_logs
  WHERE timestamp < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


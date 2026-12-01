-- ============================================================================
-- Likewise — Secretly Yours: Deny-By-Default Row Level Security (RLS) Policies
-- ============================================================================
-- Core security invariants:
-- 1. RLS enabled on ALL 32 tables.
-- 2. Sensitive tables (assignments, conversation_members, event_invitations,
--    messages, clues, gift_progress, audit_logs, platform_roles) have ZERO
--    direct client SELECT/INSERT/UPDATE/DELETE policies — they are accessed
--    exclusively via server-side API routes that project anonymous/authorised DTOs.
-- 3. Multi-event isolation enforced via current_profile_id() & is_event_member().
-- ============================================================================

-- Helper functions (SECURITY DEFINER to safely inspect membership without infinite recursion)
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_event_member(p_event_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.event_members
    WHERE event_id = p_event_id
      AND user_id = public.current_profile_id()
      AND membership_status IN ('JOINED', 'CONFIRMED')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_event_organiser(p_event_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.event_members
    WHERE event_id = p_event_id
      AND user_id = public.current_profile_id()
      AND role = 'ORGANISER'
      AND membership_status IN ('JOINED', 'CONFIRMED')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_roles
    WHERE user_id = public.current_profile_id()
      AND role = 'PLATFORM_ADMIN'
      AND revoked_at IS NULL
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS on all 32 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matching_exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_personalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_constraints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_read_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.santa_guesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appreciation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- profiles: own profile full access; co-members in shared events read display info
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_self_or_comember" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.event_members em1
      JOIN public.event_members em2 ON em1.event_id = em2.event_id
      WHERE em1.user_id = public.current_profile_id()
        AND em2.user_id = profiles.id
        AND em1.membership_status IN ('JOINED', 'CONFIRMED')
        AND em2.membership_status IN ('JOINED', 'CONFIRMED')
    )
  );

CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- events: members can read their own events; organiser can update
-- ----------------------------------------------------------------------------
CREATE POLICY "events_select_member" ON public.events
  FOR SELECT TO authenticated
  USING (public.is_event_member(id) OR owner_id = public.current_profile_id());

CREATE POLICY "events_insert_authenticated" ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.current_profile_id());

CREATE POLICY "events_update_organiser" ON public.events
  FOR UPDATE TO authenticated
  USING (public.is_event_organiser(id))
  WITH CHECK (public.is_event_organiser(id));

-- ----------------------------------------------------------------------------
-- event_members: strictly scoped to co-members of the same event
-- ----------------------------------------------------------------------------
CREATE POLICY "event_members_select_same_event" ON public.event_members
  FOR SELECT TO authenticated
  USING (public.is_event_member(event_id));

-- ----------------------------------------------------------------------------
-- Catalog tables: read-only for authenticated users (active items)
-- ----------------------------------------------------------------------------
CREATE POLICY "gift_categories_select_active" ON public.gift_categories
  FOR SELECT TO authenticated
  USING (active = TRUE OR public.is_platform_admin());

CREATE POLICY "discovery_cards_select_active" ON public.discovery_cards
  FOR SELECT TO authenticated
  USING (active = TRUE OR public.is_platform_admin());

CREATE POLICY "feature_flags_select_authenticated" ON public.feature_flags
  FOR SELECT TO authenticated
  USING (TRUE);

-- ----------------------------------------------------------------------------
-- User-owned gifting profile tables
-- ----------------------------------------------------------------------------
CREATE POLICY "user_preferences_own_all" ON public.user_preferences
  FOR ALL TO authenticated
  USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

CREATE POLICY "gift_personalities_select_own" ON public.gift_personalities
  FOR SELECT TO authenticated
  USING (user_id = public.current_profile_id());

CREATE POLICY "wishlist_items_own_all" ON public.wishlist_items
  FOR ALL TO authenticated
  USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

CREATE POLICY "gift_constraints_own_all" ON public.gift_constraints
  FOR ALL TO authenticated
  USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

-- ----------------------------------------------------------------------------
-- Event engagement tables (scoped to event members)
-- ----------------------------------------------------------------------------
CREATE POLICY "challenges_select_member" ON public.challenges
  FOR SELECT TO authenticated
  USING (public.is_event_member(event_id));

CREATE POLICY "event_announcements_select_member" ON public.event_announcements
  FOR SELECT TO authenticated
  USING (public.is_event_member(event_id));

CREATE POLICY "event_memories_select_member" ON public.event_memories
  FOR SELECT TO authenticated
  USING (
    (visibility = 'EVENT_ONLY' AND public.is_event_member(event_id))
    OR user_id = public.current_profile_id()
  );

CREATE POLICY "event_memories_delete_own" ON public.event_memories
  FOR DELETE TO authenticated
  USING (user_id = public.current_profile_id());

-- ----------------------------------------------------------------------------
-- Notifications & Push subscriptions (strictly own records)
-- ----------------------------------------------------------------------------
CREATE POLICY "notifications_own_select_update" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = public.current_profile_id());

CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

CREATE POLICY "push_subscriptions_own_all" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

-- ----------------------------------------------------------------------------
-- EXPLICIT ZERO-CLIENT-POLICY TABLES (Server-side Service Role ONLY):
--   - public.assignments
--   - public.draw_versions
--   - public.matching_exclusions
--   - public.event_invitations
--   - public.conversations
--   - public.conversation_members
--   - public.messages
--   - public.message_read_receipts
--   - public.clues
--   - public.santa_guesses
--   - public.gift_progress
--   - public.challenge_completions
--   - public.points_ledger
--   - public.appreciation_messages
--   - public.abuse_reports
--   - public.audit_logs
--   - public.platform_roles
--
-- With RLS enabled and NO policies for anon/authenticated roles, PostgreSQL
-- denies every direct PostgREST / client query by default.
-- ----------------------------------------------------------------------------


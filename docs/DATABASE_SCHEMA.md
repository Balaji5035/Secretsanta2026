# Likewise — Database Schema & Entity Relationship Diagram

All 32 tables defined in Section 15 of the BRD are implemented in PostgreSQL via versioned migrations in [supabase/migrations/0001_initial_schema.sql](file:///c:/Sadhwikaproject/supabase/migrations/0001_initial_schema.sql) with deny-by-default Row Level Security in [supabase/migrations/0002_rls_policies.sql](file:///c:/Sadhwikaproject/supabase/migrations/0002_rls_policies.sql).

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ events : "owns"
    profiles ||--o{ event_members : "participates"
    profiles ||--o{ user_preferences : "swipes"
    profiles ||--o{ gift_personalities : "generates"
    profiles ||--o{ wishlist_items : "curates"
    profiles ||--o{ gift_constraints : "sets"
    profiles ||--o{ notifications : "receives"
    profiles ||--o{ push_subscriptions : "registers"
    profiles ||--o{ platform_roles : "holds"

    events ||--o{ event_members : "has"
    events ||--o{ event_invitations : "issues"
    events ||--o{ matching_exclusions : "enforces"
    events ||--o{ draw_versions : "tracks"
    events ||--o{ assignments : "contains"
    events ||--o{ conversations : "hosts"
    events ||--o{ clues : "schedules"
    events ||--o{ santa_guesses : "collects"
    events ||--o{ challenges : "runs"
    events ||--o{ points_ledger : "awards"
    events ||--o{ event_memories : "stores"
    events ||--o{ appreciation_messages : "collects"
    events ||--o{ event_announcements : "broadcasts"
    events ||--o{ abuse_reports : "tracks"
    events ||--o{ audit_logs : "audits"

    draw_versions ||--o{ assignments : "groups"
    event_members ||--o{ assignments : "santa_or_recipient"
    assignments ||--|| conversations : "creates"
    assignments ||--|| gift_progress : "tracks"
    assignments ||--o{ clues : "attaches"

    conversations ||--o{ conversation_members : "maps_anonymously"
    conversations ||--o{ messages : "contains"
    messages ||--o{ message_read_receipts : "tracks_reads"

    gift_categories ||--o{ discovery_cards : "contains"
    gift_categories ||--o{ wishlist_items : "categorises"
    discovery_cards ||--o{ user_preferences : "rated_by"

    challenges ||--o{ challenge_completions : "completed_by"
```

---

## 2. Complete Table Catalogue (32 Tables)

| # | Table | Purpose | Key Constraints & Indexes |
|---|---|---|---|
| 1 | `profiles` | User profile, currency, timezone, privacy settings | `UNIQUE(auth_user_id)`, ISO currency check |
| 2 | `events` | Generic celebration/gifting event container | State enum, budget `min <= max`, UTC dates |
| 3 | `event_members` | Membership, role (`ORGANISER`, `PARTICIPANT`), status | `UNIQUE(event_id, user_id)` |
| 4 | `event_invitations` | Secure hashed invite tokens + short join codes | `UNIQUE(token_hash)`, expiry/revocation/max uses |
| 5 | `matching_exclusions` | Directional exclusions between members | `CHECK(giver_member_id <> excluded_recipient_member_id)`, unique pair |
| 6 | `draw_versions` | Versioned draw history (`DRAFT`, `PUBLISHED`, `INVALIDATED`) | Partial unique index: max 1 `PUBLISHED` per event |
| 7 | `assignments` | Confidential Santa -> Recipient mapping | `CHECK(santa_member_id <> recipient_member_id)`, unique Santa & unique Recipient per draw version. **Zero direct client RLS access.** |
| 8 | `gift_categories` | Configurable gifting categories | `UNIQUE(name)`, `sort_order` |
| 9 | `discovery_cards` | Swipeable discovery prompts/items | FK to `gift_categories`, `active` |
| 10 | `user_preferences` | Swipe outcomes (`LOVE`, `LIKE`, `NOT_FOR_ME`, `SKIP`) | `UNIQUE(user_id, discovery_card_id)` |
| 11 | `gift_personalities` | Computed gift personality & summary | Indexed by `(user_id, generated_at DESC)` |
| 12 | `wishlist_items` | Personal wishlist with visibility scopes | Visibility enum (`ONLY_ME`, `ASSIGNED_SANTA`, `EVENT_PARTICIPANTS`) |
| 13 | `gift_constraints` | Avoid list, already own, colours, brands, sizes, dietary | Visibility enum, FK to `profiles` |
| 14 | `conversations` | 1-to-1 anonymous chat per active assignment | `UNIQUE(assignment_id)` |
| 15 | `conversation_members` | Maps `event_member_id` <-> `anonymous_identifier` | `UNIQUE(conversation_id, event_member_id)`. **Server-only mapping.** |
| 16 | `messages` | Anonymous messages with moderation state | Indexed by `(conversation_id, created_at)` |
| 17 | `message_read_receipts` | Per-member read receipts | `UNIQUE(message_id, event_member_id)` |
| 18 | `clues` | Santa-submitted clues with release schedule | Indexed by `(event_id, assignment_id, release_at)` |
| 19 | `santa_guesses` | Participant's Santa prediction + confidence + lock | `UNIQUE(event_id, participant_member_id)` |
| 20 | `gift_progress` | Preparation status timeline per assignment | `UNIQUE(assignment_id)` |
| 21 | `challenges` | Daily Advent-style challenges per event | Time-bounded `starts_at`, `ends_at`, points |
| 22 | `challenge_completions` | Participant completion & optional response | `UNIQUE(challenge_id, participant_member_id)` |
| 23 | `points_ledger` | Auditable, idempotent points awards | `UNIQUE(event_id, participant_member_id, activity_type, reference_id)` |
| 24 | `notifications` | In-app notification centre records | Indexed by `(user_id, read_at, created_at DESC)` |
| 25 | `push_subscriptions` | Web Push endpoints | `UNIQUE(user_id, endpoint)` |
| 26 | `event_memories` | Private gallery photo metadata & storage paths | Private bucket paths only, visibility enum |
| 27 | `appreciation_messages` | Thank-you notes post-reveal | FK to `event_members` |
| 28 | `event_announcements` | Organiser announcements | Indexed by `(event_id, created_at DESC)` |
| 29 | `abuse_reports` | User reports on messages/memories/participants | Status enum (`OPEN`, `REVIEWING`, `RESOLVED`, `DISMISSED`) |
| 30 | `audit_logs` | Security & lifecycle audit trail (no secrets/PII bodies) | Indexed by `(event_id, timestamp DESC)` |
| 31 | `platform_roles` | Explicit backend-verified admin roles | `UNIQUE(user_id, role)` |
| 32 | `feature_flags` | Runtime feature flags | `UNIQUE(feature_key)` |

---

## 3. Row Level Security (RLS) Strategy

- **Default Deny**: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` is enabled on **all 32 tables**.
- **Strict Confidentiality Tables** (`assignments`, `conversation_members`, `event_invitations`, `audit_logs`, `platform_roles`): No `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies for `authenticated` or `anon` roles. Accessed exclusively via server-side API routes using the Supabase Service Role key after strict server-side authorization checks.
- **Cross-Event Isolation**: Event-scoped tables verify `EXISTS (SELECT 1 FROM event_members WHERE event_id = ... AND user_id = auth_profile_id() AND membership_status <> 'REMOVED')`.
- **Negative Preference Privacy**: `user_preferences` with `preference_strength = 'NOT_FOR_ME'` are restricted to the owner and (when explicitly permitted) server-projected to their assigned Santa only.

---

## 4. Data Retention Policy

Configurable cleanup function (`purge_expired_data()`) supports:
- Anonymous conversations & messages: **90 days** after event `COMPLETED` / `ARCHIVED`.
- Event operational data: **12 months** after completion.
- Security audit logs: **90 days** rolling window (or longer per compliance config).
- User preferences & wishlists: retained until user deletes them or deletes their account.
- Account deletion: removes personal profile fields, revokes sessions/push tokens, deletes private wishlist/preferences, and anonymises historical event references without breaking active circles' referential integrity.


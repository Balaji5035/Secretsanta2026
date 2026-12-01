# Likewise — Requirements Traceability Matrix & Implementation Backlog

## 1. Requirements Traceability Matrix (RTM)

| Req ID | Requirement | Priority | Primary API / Service | Database Tables | UI Screen(s) | Verification |
|---|---|---|---|---|---|---|
| **FR-001** | Authentication (Google, Magic Link, OTP, invite redirect, account deletion) | P0 | `/api/auth/*`, `/api/account`, `src/lib/auth/*` | `profiles` | S02 Auth, S18 Profile | Integration + Security |
| **FR-002** | Reusable User Profile & Privacy Controls | P0 | `GET/PATCH /api/profile`, `GET /api/profile/export` | `profiles` | S03 Onboarding, S18 Profile | Integration |
| **FR-003** | 5-Step Event Creation Wizard | P0 | `POST /api/events` | `events`, `event_members`, `event_invitations` | S05 Create Event | Integration + E2E |
| **FR-004** | Secure Event Invitations (hashed token, code, QR, revoke, regenerate) | P0 | `/api/events/:id/invitations`, `/api/invitations/:token/*` | `event_invitations` | S06 Join Event, S16 Organiser | Security + Integration |
| **FR-005** | Participant Management & Exclusions | P0 | `/api/events/:id/participants/*`, `/api/events/:id/exclusions` | `event_members`, `matching_exclusions` | S07 Circle, S16 Organiser | Integration |
| **FR-006** | Secure Secret Santa Matching Engine (transactional, exclusions, redraw) | P0 | `/api/events/:id/draw/*`, `src/lib/domain/matching.ts` | `draw_versions`, `assignments`, `conversations`, `conversation_members`, `gift_progress` | S10 Mission, S16 Organiser | Unit (3..500) + Security |
| **FR-007** | Gift Discovery — Discover Your Vibe (swipe cards + personality) | P0 | `/api/discovery/cards`, `/api/preferences/*` | `gift_categories`, `discovery_cards`, `user_preferences`, `gift_personalities` | S08 Discover | Unit + Integration |
| **FR-008** | Wishlist & Gift Constraints (visibility, reorder, avoid list) | P0 | `/api/wishlist/*`, `/api/constraints/*` | `wishlist_items`, `gift_constraints` | S09 Wishlist | Integration + Security |
| **FR-009** | Recipient Gift Intelligence ("Your Secret Mission") | P0 | `GET /api/events/:id/my-recipient` | `assignments`, `profiles`, `user_preferences`, `wishlist_items`, `gift_constraints`, `gift_personalities` | S10 My Secret Mission | Security + Integration |
| **FR-010** | Rule-Based Gift Recommendation Engine | P1 | `src/lib/domain/recommendations.ts`, `GET /api/events/:id/my-recipient` | `user_preferences`, `wishlist_items`, `gift_constraints` | S10 My Secret Mission | Unit |
| **FR-011** | Anonymous Real-Time Messaging (Santa & Recipient tabs, identity isolation) | P0 | `/api/events/:id/conversations`, `/api/conversations/:id/messages`, `/api/conversations/:id/read`, `/api/abuse-reports` | `conversations`, `conversation_members`, `messages`, `message_read_receipts`, `abuse_reports` | S11 Anonymous Chat | Security + Integration |
| **FR-012** | Mystery Clues (submit, schedule, release) | P1 | `POST/GET /api/events/:id/clues`, `/api/events/:id/my-clues` | `clues` | S10 Mission, S12 Mystery | Integration |
| **FR-013** | Guess Your Santa (candidates, confidence, lock, reveal scoring) | P1 | `POST/GET /api/events/:id/guess`, `/api/events/:id/my-guess` | `santa_guesses`, `points_ledger` | S12 Mystery, S14 Reveal | Security + Integration |
| **FR-014** | Daily Christmas Challenges | P1 | `GET/POST /api/events/:id/challenges/*` | `challenges`, `challenge_completions` | S13 Daily Challenges | Integration |
| **FR-015** | Gamification & Auditable Idempotent Points Ledger + Leaderboard | P1 | `src/lib/domain/points.ts`, `GET /api/events/:id/leaderboard` | `points_ledger` | S07 Circle, S13 Challenges | Unit + Integration |
| **FR-016** | Gift Preparation Tracker | P0 | `GET/PATCH /api/events/:id/my-gift-progress` | `gift_progress` | S10 Mission, S16 Organiser | Integration |
| **FR-017** | Server-Authoritative Event Countdown | P0 | `GET /api/events/:id`, `GET /api/events/:id/reveal-status` | `events` | S04 Home, S07 Circle, S14 Reveal | Unit + Integration |
| **FR-018** | Grand Reveal (Mode A/B/C, animated gift box, reduced motion, server gate) | P0 | `/api/events/:id/reveal-status`, `/api/events/:id/reveal/start`, `/api/events/:id/my-santa` | `events`, `assignments`, `santa_guesses` | S14 Reveal | Security + Integration |
| **FR-019** | Private Event Memories Gallery | P1 | `GET/POST/DELETE /api/events/:id/memories` | `event_memories`, `appreciation_messages` | S15 Memories | Integration + Security |
| **FR-020** | Christmas Wrapped Personalised Summary & Safe Share Card | P1 | `GET /api/events/:id/wrapped` | `gift_personalities`, `points_ledger`, `challenge_completions`, `santa_guesses`, `appreciation_messages` | S15 Memories / Wrapped | Integration |
| **FR-021** | In-App Notifications, Preferences & Web Push | P0 | `/api/notifications/*`, `/api/push/subscribe` | `notifications`, `push_subscriptions` | S17 Notifications | Integration |
| **FR-022** | Multiple Concurrent Events & Context Switching | P0 | `GET /api/events`, event-scoped routes | `event_members`, `events` | S04 Home, S07 Circle | Security + Integration |
| **FR-023** | Organiser Dashboard (readiness, controls, announcements, analytics) | P0 | `/api/events/:id/organiser`, `/api/events/:id/announcements`, `/api/events/:id/reminders` | `events`, `event_members`, `gift_progress`, `event_announcements` | S16 Organiser Dashboard | Security + Integration |
| **FR-024** | Platform Administration Portal | P0 | `/api/admin/statistics`, `/api/admin/reports/*`, `/api/admin/feature-flags`, `/api/admin/categories`, `/api/admin/audit-logs` | `platform_roles`, `abuse_reports`, `feature_flags`, `gift_categories`, `audit_logs` | S19 Admin Portal | Security + Integration |
| **PWA** | Manifest, Icons (192/512/maskable), Safe SW, Offline Fallback, Install Prompt | P0 | `public/manifest.webmanifest`, `public/sw.js`, `/offline` | N/A | Global App Shell | Unit + Manual/Build |

---

## 2. Implementation Backlog (Phased Delivery)

### Phase 1: Foundation (P0)
- [x] Architecture, ERD, Threat Model, Traceability Matrix
- [ ] Next.js 15 App Router + TypeScript strict + Tailwind CSS + Lucide + Framer Motion + Zod
- [ ] Forest Green & Warm Cream design tokens + Dark Mode + UI Component Library
- [ ] All 32-table PostgreSQL schema + RLS policies + catalog seeds + demo seeds
- [ ] Dual Repository Layer (`SupabaseRepository` + dev-only `LocalDevRepository`)
- [ ] Auth flows (Supabase Auth + dev demo switcher strictly blocked in prod), Profile & Onboarding
- [ ] Public Landing Page, Privacy Policy, Terms of Service, PWA Manifest, Icons, Safe Service Worker, Offline page

### Phase 2: Secret Santa Core (P0)
- [ ] 5-Step Event Creation Wizard + Multi-currency & Timezone support
- [ ] Secure Hashed Invitations + Join Codes + QR Code + WhatsApp/Native Sharing
- [ ] Join Event landing page (scoped public metadata) + duplicate/closed event checks
- [ ] Event Lifecycle State Machine (10 states, server-enforced transitions, audit log)
- [ ] Matching Exclusions (directional & bidirectional)
- [ ] Cryptographic Matching Engine (3–500 participants, feasibility checks, transactional publish, controlled reset)
- [ ] Organiser Dashboard (readiness metrics, controls, announcements, reminders)

### Phase 3: Social Gifting (P0)
- [ ] Swipeable Gift Discovery Deck (touch gestures + accessible buttons) + Gift Personality Engine
- [ ] Wishlist CRUD + Priority/Reordering + Visibility Controls + Gift Constraints (avoid list, colours, sizes)
- [ ] "Your Secret Mission" Recipient Gift Intelligence + Rule-Based Gift Recommendations
- [ ] Anonymous Messaging (Separate "My Recipient" & "My Santa" tabs, live polling/realtime, suggested starters, read receipts, rate limiting, abuse reporting, strict zero-identity-leak DTOs)
- [ ] Gift Preparation Tracker (7 statuses + personal timeline + organiser aggregate readiness)

### Phase 4: Celebration (P0)
- [ ] Dynamic Server-Authoritative Event Countdowns
- [ ] In-App Notification Centre + Unread badges + Mark all read + Deep links + Web Push subscription
- [ ] Grand Reveal (Server-enforced timing gate, animated gift box, confetti, reduced-motion mode, optional muted-by-default sound, Mode A/B/C support)
- [ ] Appreciation Messages & Event Completion/Archiving

### Phase 5: Engagement Enhancements (P1)
- [ ] Mystery Clues (submit, schedule, release to recipient)
- [ ] Guess Your Santa (candidate list, clues review, confidence score, lock, reveal results)
- [ ] Daily Christmas Challenges (Advent timeline, unlock windows, completions)
- [ ] Auditable Idempotent Points Ledger + Configurable Leaderboard
- [ ] Private Event Memories Gallery (photo upload with validation, captions, reactions, report/delete)
- [ ] Christmas Wrapped Personalised Summary & Privacy-Safe Shareable Card
- [ ] Platform Administration Portal (stats, abuse reports, feature flags, category management, audit logs)

### Phase 6: Quality, Security & Launch Verification
- [ ] Automated Unit Tests (Matching Engine 3..500, feasibility, concurrency, state machine, recommendations, personality, points idempotency)
- [ ] Automated Integration & Security Tests (Multi-event isolation, assignment confidentiality, anonymous identity isolation, early reveal denial, revoked invites, admin RBAC)
- [ ] Production build verification (`next build` + TypeScript strict + lint)
- [ ] Documentation completion (README, API docs, Security docs, Production Readiness Checklist, Known Limitations)


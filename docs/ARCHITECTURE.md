# Likewise — Secretly Yours: Product Architecture

**Version:** 1.0  
**Campaign:** Secretly Yours — Christmas 2026  
**Tagline:** Less guessing. More gifting.

---

## 1. Architectural Overview

Likewise is a mobile-first, production-oriented Progressive Web Application (PWA) built with **Next.js (App Router, React, TypeScript)**, **Tailwind CSS**, and **Supabase (PostgreSQL, Auth, Row Level Security, Realtime, Private Storage)**.

The platform is intentionally engineered as a **generic social gifting and celebration engine** (`event_type = 'SECRET_SANTA' | 'BIRTHDAY' | 'ANNIVERSARY' | 'WEDDING' | 'GROUP_GIFT' | 'FESTIVAL_GIFTING' | 'COLLABORATIVE_SHOPPING'`) with Christmas ("Secretly Yours") implemented strictly as a replaceable visual and campaign theme layer.

```mermaid
flowchart TB
    subgraph Client["Client Layer (Mobile-First PWA)"]
        UI["Next.js React UI & Design System"]
        SW["Service Worker (Shell + Static Cache Only)"]
        Push["Web Push & In-App Notification Client"]
        Share["Web Share API / WhatsApp Deep Link"]
    end

    subgraph App["Application Layer (Next.js App Router Server)"]
        MW["Auth & Security Headers Middleware"]
        API["Validated REST API Routes (Zod + Rate Limit)"]
        SM["Event Lifecycle State Machine"]
        ME["Cryptographic Matching Engine"]
        RE["Rule-Based Gift Recommendation Engine"]
        AM["Anonymous Messaging Gateway"]
        RV["Server-Authoritative Reveal Gatekeeper"]
        GM["Gamification & Idempotent Points Ledger"]
    end

    subgraph Data["Data & Auth Layer (Supabase / PostgreSQL)"]
        Auth["Supabase Auth (Google OAuth, Magic Link, OTP)"]
        DB["PostgreSQL (32 Tables + Strict RLS)"]
        RT["Supabase Realtime (Scoped Channels)"]
        Storage["Private Object Storage (Signed URLs)"]
        Audit["Append-Only Security Audit Logs"]
    end

    Client -->|HTTPS + Cookies| MW
    MW --> API
    API --> SM & ME & RE & AM & RV & GM
    SM & ME & RE & AM & RV & GM -->|Service Role / Scoped Session| DB
    API --> Auth
    API --> Storage
    API --> Audit
    Client -.->|Scoped Realtime / SSE| RT
```

---

## 2. Core Architectural Principles

1. **Zero Client-Side Secret Leakage**: Secret Santa assignments (`assignments`), identity mappings (`conversation_members`), and unrevealed Santa identities are **never** exposed to client bundles, SSR props, public queries, Realtime broadcasts, or Service Worker caches. Every privileged lookup passes through narrowly scoped server-side endpoints.
2. **Server-Authoritative State & Timing**: Event transitions, draw execution, reveal eligibility (`NOW() >= reveal_at` or organiser reveal trigger), and rate limits are enforced strictly on the server using UTC timestamps.
3. **Clean Repository Abstraction**:
   - **Production Mode (`SupabaseRepository`)**: Uses Supabase PostgreSQL, Supabase Auth, RLS policies, Realtime, and Private Storage.
   - **Development-Only Demo Mode (`LocalDevRepository`)**: Strictly gated to non-production environments (`APPLICATION_ENVIRONMENT !== 'production'`) so developers can run, inspect, and test multi-account flows locally without external credentials. Production builds reject demo auth bypasses at startup and request time.
4. **Theme Isolation**: Brand tokens (`#193E35` forest green, `#FFF9F0` warm cream, `#397B60` secondary green, `#C94C4C` accent red, `#D4A85D` gold) and dark mode live in CSS custom properties (`src/styles/themes.css`), allowing seasonal or event-specific themes without changing core logic.
5. **Currency & Timezone Agnostic**: All monetary budgets/prices use ISO 4217 currency codes (`NGN`, `INR`, `USD`, `GBP`, `EUR`, etc.). All timestamps are persisted in UTC ISO-8601 and formatted client-side according to the user's selected or detected IANA timezone.

---

## 3. Event Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> REGISTRATION_OPEN: Organiser opens registration
    DRAFT --> CANCELLED: Organiser cancels

    REGISTRATION_OPEN --> REGISTRATION_CLOSED: Close registration / deadline reached
    REGISTRATION_OPEN --> CANCELLED: Organiser cancels

    REGISTRATION_CLOSED --> REGISTRATION_OPEN: Reopen before draw
    REGISTRATION_CLOSED --> DRAW_COMPLETED: Transactional draw + publish
    REGISTRATION_CLOSED --> CANCELLED: Organiser cancels

    DRAW_COMPLETED --> MYSTERY_PERIOD: Assignments active / mystery begins
    DRAW_COMPLETED --> REGISTRATION_CLOSED: Controlled reset (audited)
    DRAW_COMPLETED --> CANCELLED: Organiser cancels

    MYSTERY_PERIOD --> GIFT_EXCHANGE: Gift exchange period begins
    MYSTERY_PERIOD --> REGISTRATION_CLOSED: Controlled reset (audited + notified)
    MYSTERY_PERIOD --> CANCELLED: Organiser cancels

    GIFT_EXCHANGE --> REVEALED: Reveal authorised & triggered
    GIFT_EXCHANGE --> CANCELLED: Organiser cancels

    REVEALED --> COMPLETED: Event wrapped & memories collected
    COMPLETED --> ARCHIVED: Organiser archives event

    ARCHIVED --> [*]
    CANCELLED --> [*]
```

### Enforced Lifecycle Invariants
- Minimum 3 confirmed/eligible participants before `DRAW_COMPLETED`.
- Registration cannot accept new joins once `DRAW_COMPLETED` is reached.
- Only one active `draw_versions` record per event (`status = 'PUBLISHED'`).
- Resetting a draw after assignments were viewed requires explicit organiser confirmation, records an audit log entry, invalidates old `conversations` and `draw_versions`, and notifies all affected participants.
- `GET /api/events/:id/my-santa` returns `403 Forbidden` unless the event is in `REVEALED`/`COMPLETED`/`ARCHIVED` OR `NOW() >= event.reveal_at` (when `status` is `GIFT_EXCHANGE` or later and reveal mode permits individual unlock).

---

## 4. Screen Hierarchy

```mermaid
flowchart LR
    Root["/ (S01 Public Landing)"]
    Auth["/auth (S02 Auth + Invite Context)"]
    Join["/join/[token] (S06 Public Invite Landing)"]
    Onb["/onboarding (S03 2-Min Onboarding)"]

    subgraph AppShell["Authenticated App Shell (5-Tab Mobile Nav / Desktop Sidebar)"]
        Home["/home (S04 Home Dashboard)"]
        Discover["/discover (S08 Swipe Discovery + Personality)"]
        Circle["/circles & /events/[id] (S07 Circle Hub)"]
        Secret["/events/[id]/secret (Secret Hub)"]
        Profile["/profile (S18 Profile & Privacy)"]
    end

    Create["/events/new (S05 5-Step Event Wizard)"]
    Wishlist["/wishlist (S09 Wishlist & Constraints)"]
    Notif["/notifications (S17 Notification Centre)"]
    Admin["/admin (S19 Platform Admin Portal)"]

    subgraph SecretSub["Secret & Celebration Views"]
        Mission["/events/[id]/mission (S10 My Secret Mission)"]
        Chat["/events/[id]/chat (S11 Anonymous Chat: Santa & Recipient)"]
        Guess["/events/[id]/mystery (S12 Clues & Guess Your Santa)"]
        Challenges["/events/[id]/challenges (S13 Daily Challenges & Leaderboard)"]
        Reveal["/events/[id]/reveal (S14 Grand Reveal)"]
        Memories["/events/[id]/memories (S15 Event Memories & Wrapped)"]
        Organiser["/events/[id]/organiser (S16 Organiser Dashboard)"]
    end

    Root --> Auth & Join
    Join --> Auth
    Auth --> Onb --> Home
    Home --> Create & Notif & Circle & Discover & Secret & Profile
    Profile --> Wishlist & Admin
    Circle --> Organiser & Challenges & Memories & Reveal
    Secret --> Mission & Chat & Guess & Reveal
```

---

## 5. Application Folder Structure

```text
likewise/
├── docs/                           # Architecture, ERD, Threat Model, Traceability, API, Security, Ops
├── public/
│   ├── icons/                      # PWA 192x192, 512x512, maskable PNG/SVG icons
│   ├── manifest.webmanifest        # PWA Web App Manifest
│   └── sw.js                       # Network-first / cache-safe Service Worker
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql # All 32 tables, enums, constraints, indexes, triggers
│   │   ├── 0002_rls_policies.sql   # Deny-by-default Row Level Security & helper functions
│   │   └── 0003_seed_catalog.sql   # Gift categories, discovery cards, default feature flags
│   └── seed_demo.sql               # Development-only fictional demo circle & users
├── src/
│   ├── app/
│   │   ├── (public)/               # Landing page, privacy, terms, offline fallback
│   │   ├── auth/                   # Sign-in, OAuth callback, magic link verify
│   │   ├── join/[token]/           # Scoped public invite preview & accept flow
│   │   ├── onboarding/             # 2-minute profile & initial vibe setup
│   │   ├── (app)/                  # Authenticated app shell (Home, Discover, Circles, Wishlist, Profile, Notifications)
│   │   │   ├── home/
│   │   │   ├── discover/
│   │   │   ├── wishlist/
│   │   │   ├── circles/
│   │   │   ├── events/
│   │   │   │   ├── new/            # 5-step event creation wizard
│   │   │   │   └── [id]/           # Circle, Mission, Chat, Mystery, Challenges, Reveal, Memories, Organiser
│   │   │   ├── notifications/
│   │   │   └── profile/
│   │   ├── admin/                  # Restricted Platform Administration Portal
│   │   └── api/                    # All REST endpoints (Zod-validated, auth & RBAC enforced)
│   ├── components/
│   │   ├── ui/                     # Design system primitives (Button, Card, Modal, Drawer, Skeleton, Toast, etc.)
│   │   ├── layout/                 # Mobile 5-tab BottomNav, Desktop Sidebar, AppShell, EventSwitcher
│   │   ├── pwa/                    # InstallPrompt (Android/iOS), SwUpdateBanner, OfflineBanner
│   │   └── features/               # DiscoveryDeck, Countdown, GiftBoxReveal, ChatWindow, Wizard, etc.
│   ├── lib/
│   │   ├── auth/                   # Session resolution, Supabase SSR/Admin clients, RBAC guards
│   │   ├── db/                     # Repository interface, SupabaseRepository, LocalDevRepository, demo seed
│   │   ├── domain/                 # Matching engine, Event state machine, Personality engine, Recommendation engine, Points ledger
│   │   ├── security/               # Token hashing, rate limiter, sanitization, SSRF/URL validator, audit logger
│   │   ├── validation/             # Zod schemas for all API requests & forms
│   │   ├── notifications/          # In-app notification dispatcher, Web Push helper, Email adapter
│   │   └── utils/                  # Currency formatting, timezone formatting, cn() helper, analytics
│   ├── types/                      # Strict TypeScript domain & API types
│   └── middleware.ts               # Security headers, session refresh, route protection
├── tests/
│   ├── unit/                       # Matching engine (3..500), state machine, recommendations, personality, security
│   ├── integration/                # Full lifecycle API tests, multi-event isolation, privacy & reveal gates
│   └── security/                   # Assignment confidentiality, anonymous messaging isolation, RLS SQL checks
├── .env.example                    # Documented environment variable template
├── next.config.ts                  # Security headers & image configuration
├── vitest.config.ts                # Automated test suite configuration
└── README.md                       # Setup, Supabase guide, deployment & operations manual
```

---

## 6. Key Technical Decisions

| Decision | Rationale |
|---|---|
| **Next.js App Router + Route Handlers** | Single deployable full-stack TypeScript unit; server-side secrets never touch client bundles; Vercel free tier friendly. |
| **Graph-theoretic Matching Engine (Backtracking + Randomized Augmenting / Hall Feasibility + CSPRNG)** | Guarantees exact 1-to-1 derangement respecting directional & bidirectional exclusions and optional anti-reciprocity, scales smoothly from 3 to 500 participants in milliseconds using `crypto.randomInt`. |
| **Hashed Invitation Tokens (`SHA-256`)** | Raw tokens are shown only at generation time or returned via authorised organiser API; database stores `token_hash` so leaked DB snapshots cannot forge joins. |
| **Strict Anonymous Projection for Messaging** | Client payloads return `{ id, conversation_id, sender_alias, is_self, body, created_at }` and NEVER include `sender_member_id`, `sender_user_id`, or profile metadata. |
| **Rule-Based Gift Recommendation Engine with Provider Interface** | Zero external AI cost or latency for launch; strictly grounded in recipient's authorised preferences, wishlist, constraints, and event budget; avoids fabricated external listings. |
| **Service Worker Safety Policy** | Caches only app shell, icons, fonts, and `/offline`. Explicitly bypasses `/api/*`, `/auth/*`, and authenticated RSC payloads to prevent sensitive data leakage on shared devices. |


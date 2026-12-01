# likewise. — Secretly Yours

**Less guessing. More gifting.**

A mobile-first, production-oriented Progressive Web Application (PWA) that transforms Secret Santa into a warm, playful social discovery and mystery gifting experience—architected as a reusable social gifting ecosystem for Christmas, birthdays, anniversaries, and group celebrations.

---

## Highlights

- **Discover Your Vibe**: Tinder-style swipeable gift discovery deck (with WCAG-accessible button controls) and automatic Gift Personality insights.
- **Zero-Leak Secret Santa Engine**: Server-side cryptographic matching engine (`crypto.randomInt`) supporting 3 to 500+ participants, directional & mutual exclusions, anti-reciprocity, transactional draw locking, and audited resets.
- **Anonymous Real-Time Messaging**: Separate **My Recipient** and **My Santa** conversation tabs with zero identity leakage, conversation starters, unread badges, rate limiting, and moderation reporting.
- **Mystery & Gamification**: Mystery Clues, Guess Your Santa detective predictions, Daily Advent Challenges, auditable idempotent Points Ledger, and privacy-respecting Leaderboards.
- **Server-Authoritative Grand Reveal**: Server-enforced unlock timing, animated gift box reveal, muted-by-default gentle chime, appreciation notes, Private Event Memories gallery, and shareable Christmas Wrapped.
- **Global-First & Installable PWA**: Multi-currency (NGN, INR, USD, GBP, EUR, CAD, KES, ZAR), UTC-stored / timezone-aware dates, warm Forest Green & Cream design system with Dark Mode, PWA manifest, icons, cache-safe Service Worker, and offline fallback.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ (tested on Node 22)
- npm 10+

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
- **Zero-Config Local Demo Mode**: Leave `NEXT_PUBLIC_SUPABASE_URL` blank with `APPLICATION_ENVIRONMENT=development` to run immediately with 5 pre-seeded fictional personas (`Amara`, `Rohan`, `Clara`, `Tunde`, `Maya`), 2 demo circles (one in `MYSTERY_PERIOD` and one in `REGISTRATION_OPEN`), and an in-app persona switcher for multi-user testing.
- **Production Guard**: Local demo mode and demo auth switching are **strictly blocked** whenever `APPLICATION_ENVIRONMENT=production`.

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

Demo join codes available out of the box:
- `COZY-2026` (Open Registration — join, add exclusions, and run a live Secret Santa draw!)
- `GIFT-2026` (Active Mystery Period circle)

---

## Supabase Production Setup

1. Create a free Supabase project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order via the Supabase SQL Editor or CLI:
   - `supabase/migrations/0001_initial_schema.sql` (All 32 tables, enums, constraints, indexes, triggers, retention cleanup function)
   - `supabase/migrations/0002_rls_policies.sql` (Deny-by-default Row Level Security on all 32 tables)
   - `supabase/migrations/0003_seed_catalog.sql` (18 gift categories, 18 discovery cards, default feature flags)
3. Enable **Google OAuth** and **Email Magic Link / OTP** in Supabase Auth → Providers, setting the callback URL to:
   `https://<your-domain>/api/auth/callback`
4. Create a private storage bucket named `event-memories` for event photo uploads.
5. Add your environment variables to Vercel / hosting:
   - `NEXT_PUBLIC_APP_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-only — never expose to browser!)
   - `APPLICATION_ENVIRONMENT=production`

---

## Automated Tests

```bash
# Run full unit, matching algorithm (3..500), integration & security suite
npm test

# Run security & confidentiality tests only
npm run test:security

# Run matching engine stress tests only
npm run test:matching

# Typecheck & Production Build
npm run typecheck
npm run build
```

---

## Documentation

- [Product Architecture, Lifecycle & Folder Structure](docs/ARCHITECTURE.md)
- [Database Schema & Entity Relationship Diagram (32 Tables)](docs/DATABASE_SCHEMA.md)
- [Security Threat Model & Privacy Architecture](docs/SECURITY_THREAT_MODEL.md)
- [Requirements Traceability Matrix & Implementation Backlog](docs/REQUIREMENTS_TRACEABILITY.md)
- [REST API Documentation](docs/API.md)
- [Production Readiness Checklist & Known Limitations](docs/PRODUCTION_READINESS.md)


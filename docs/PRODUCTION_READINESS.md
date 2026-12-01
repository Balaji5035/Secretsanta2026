# Likewise — Production Readiness Checklist & Known Limitations

## 1. Production Readiness Checklist

### Security & Confidentiality
- [x] RLS enabled on all 32 PostgreSQL tables (`supabase/migrations/0002_rls_policies.sql`)
- [x] Zero direct client RLS read policies on `assignments`, `conversation_members`, `event_invitations`, `audit_logs`, `platform_roles`
- [x] Development demo auth strictly disabled when `APPLICATION_ENVIRONMENT=production`
- [x] Server-authoritative reveal timing enforced in `/api/events/:id/my-santa`
- [x] Anonymous messages return safe DTOs (`sender_alias`, `is_self`) with zero `sender_member_id` or user profile leaks
- [x] Invitation tokens & join codes stored as SHA-256 hashes only
- [x] Per-event draw lock + PostgreSQL partial unique index prevent duplicate concurrent draws
- [x] Security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`) configured in `next.config.ts`
- [x] Service Worker explicitly bypasses `/api/*`, `/auth/*`, and authenticated routes from offline cache

### Functionality & UX
- [x] All P0 & P1 BRD features implemented across 19 responsive mobile-first screens
- [x] Multi-currency (NGN, INR, USD, GBP, EUR, etc.) & UTC-stored / local-timezone display
- [x] Accessible swipe alternatives, keyboard focus indicators, reduced-motion support, dark mode tokens
- [x] PWA Web App Manifest, 192px/512px/maskable PNG icons, offline fallback, controlled SW updates, Android/iOS install guidance

### Operational & Deployment
- [ ] Provision production Supabase project and apply SQL migrations `0001`–`0003`
- [ ] Configure Google OAuth & Email SMTP provider in Supabase Auth
- [ ] Set production environment variables (`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APPLICATION_ENVIRONMENT=production`) in Vercel
- [ ] Generate VAPID keys and enable scheduled `purge_expired_data()` pg_cron job in Supabase
- [ ] Perform independent legal review before publishing formal NDPA/GDPR compliance statements

---

## 2. Known Limitations & Planned Enhancements

1. **Real-Time Transport in Local Dev Mode**: In local development mode without Supabase credentials, anonymous chat refreshes via lightweight 4-second polling. When connected to Supabase, Realtime channels can be layered directly on top of the scoped message endpoints without exposing sender IDs.
2. **Object Storage for Memories**: In local development mode, validated memory images (<= 5 MB) are stored as data URLs inside the local JSON datastore. In production with Supabase, configure a private `event-memories` Storage bucket and issue short-lived signed URLs from `/api/events/:id/memories`.
3. **In-Memory Rate Limiter**: The built-in sliding-window rate limiter works per Node.js server instance. For multi-region serverless scale beyond 500 concurrent users, swap the bucket backend in `src/lib/security/rate-limit.ts` to Upstash Redis or Supabase Edge rate limiting.
4. **P2 Future Expansion**: Merchant product catalogues, affiliate links, group gifting contributions, and birthday/anniversary automation are intentionally excluded from MVP per BRD Section 7 & 30, while the `events.event_type` schema and `RecommendationProvider` interface are ready for seamless expansion.


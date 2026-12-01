# Likewise — Security Threat Model & Privacy Architecture

## 1. Security Objectives

1. **Absolute Assignment Confidentiality (Launch Blocker)**: No participant, organiser, or unauthenticated user can ever determine another participant's Santa assignment or their own Santa before the server-authorised reveal time.
2. **Anonymous Communication Integrity**: Participants can hold live 1-on-1 chats with both their Recipient and their Santa without leaking user IDs, emails, avatars, timestamps correlating identities, or Realtime channel subscriptions.
3. **Strict Multi-Event Tenant Isolation**: Membership in Event A grants zero visibility into Event B.
4. **Least Privilege & Separation of Duties**:
   - Event Organisers control logistics, timelines, and readiness aggregates — never individual assignments or private chats.
   - Platform Administrators handle abuse reports, feature flags, and system health — never routine access to private assignments or anonymous message bodies.

---

## 2. STRIDE Threat Model

| Threat Category | Attack Scenario | Impact | Implemented Mitigation |
|---|---|---|---|
| **Spoofing** | Forged session, tampered role claims in JWT/body, demo bypass in prod | Critical | Server-verified Supabase Auth sessions; role checks always query `event_members` / `platform_roles` on server; local demo mode throws hard error if `APPLICATION_ENVIRONMENT=production`. |
| **Tampering** | Modifying client clock to trigger early Grand Reveal | Critical | Reveal eligibility checked strictly against server UTC clock (`Date.now()`) and `events.status` / `events.reveal_at` inside `/api/events/:id/my-santa`. |
| **Tampering** | Concurrent double-click on "Run Draw" creating split/duplicate assignments | High | Transactional draw execution with per-event draw lock + PostgreSQL partial unique index (`one PUBLISHED draw_version per event`). |
| **Information Disclosure** | Inspecting Network tab, Next.js RSC payload, or Supabase REST to read `assignments` or `messages.sender_member_id` | Critical | `assignments` & `conversation_members` have zero direct client RLS read policies. API responses project safe DTOs only (`sender_alias`, `is_self`). Unrevealed Santas are never preloaded. |
| **Information Disclosure** | Shared device / PWA Service Worker caching private assignments or anonymous chats | High | `public/sw.js` explicitly excludes `/api/*`, `/auth/*`, and authenticated routes from cache; uses network-only for sensitive endpoints and clears caches on logout. |
| **Information Disclosure** | Guessing invite tokens or scraping public `/join/:token` for participant lists | High | 256-bit CSPRNG invite tokens stored as SHA-256 `token_hash`; public invite preview returns only event name, theme, budget range, exchange date, and organiser first/display name (never participant list). |
| **Elevation of Privilege** | Participant calling organiser endpoints (draw, remove member, reveal) or admin endpoints | Critical | Dedicated server authorization helpers (`requireEventOrganiser`, `requirePlatformAdmin`, `requireEventMember`) enforced on every API route. |
| **Denial of Service / Abuse** | Spamming anonymous chat, brute-forcing join codes, uploading malicious files | High | Sliding-window rate limiting on auth, invites, messaging, and draws; strict MIME/magic-byte & size validation for uploads; message reporting & moderation workflow. |
| **SSRF & XSS** | Malicious `product_url` in wishlist (`javascript:`, internal IPs) or HTML injection in chat/bios | High | Strict URL protocol allowlist (`https:`/`http:` only, blocking private/loopback IP ranges); React auto-escaping + text sanitization; strict CSP and security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`). |
| **Repudiation** | Disputed draw resets, participant removals, early reveals, or admin actions | Medium | Immutable `audit_logs` capturing `actor_id`, `event_id`, `action`, `resource_type`, `resource_id`, and safe `metadata` (explicitly excluding message bodies and secrets). |

---

## 3. Privacy-by-Design (NDPA & GDPR Principles)

- **Data Minimisation**: Only display name, optional nickname/avatar, currency, timezone, and explicit gift preferences are collected. No sensitive personal attributes are inferred or required.
- **Granular Visibility**: Wishlist items, gift constraints, and discovery preferences carry explicit visibility controls (`ONLY_ME`, `ASSIGNED_SANTA`, `EVENT_PARTICIPANTS`). Negative preferences (`NOT_FOR_ME`) are never publicly displayed.
- **User Rights**:
  - **Export**: Users can download a JSON export of their profile, preferences, wishlist, and own activity from Profile -> Privacy.
  - **Deletion**: `DELETE /api/account` removes/anonymises personal profile data, deletes wishlist & preferences, revokes push subscriptions, and preserves referential integrity for historical events.
- **No Legal Overclaiming**: Privacy notice and terms are provided transparently without claiming formal third-party legal certification.


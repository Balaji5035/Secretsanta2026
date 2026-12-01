# Likewise — REST API Documentation

All API routes return `Cache-Control: no-store, private`, validate payloads with Zod, enforce authentication and resource-level authorization server-side, and never return private Santa assignments or sender user IDs to unauthorised clients.

## Health & Authentication
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Application health & UTC server clock |
| `GET` | `/api/auth/session` | Public | Current session profile & environment mode |
| `POST` | `/api/auth/session` | Public | Email Magic Link / OTP (Supabase) or dev-only demo login |
| `DELETE` | `/api/auth/session` | Auth | Sign out & clear session |
| `GET` | `/api/auth/callback` | Public | Supabase OAuth / Magic Link callback preserving `?next=` |
| `GET/PATCH` | `/api/profile` | Auth | Read or update profile, currency, timezone & privacy settings |
| `GET` | `/api/profile/export` | Auth | NDPA / GDPR personal data JSON export |
| `DELETE` | `/api/account` | Auth | Delete & anonymise account safely |

## Events, Invitations & Participants
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET/POST` | `/api/events` | Auth | List user's circles / Create a new circle |
| `GET/PATCH` | `/api/events/:id` | Member / Organiser | Circle overview & updates |
| `POST` | `/api/events/:id/close-registration` | Organiser | Close or reopen registration |
| `POST` | `/api/events/:id/cancel` | Organiser | Cancel circle & notify members |
| `POST` | `/api/events/:id/invitations` | Organiser | Generate hashed invite token & join code |
| `GET` | `/api/invitations/:token` | Public | Scoped event preview (no participant list) |
| `POST` | `/api/invitations/:token/accept` | Auth | Join circle (idempotent duplicate protection) |
| `DELETE` | `/api/invitations/:id` | Organiser | Revoke an invitation |
| `GET` | `/api/events/:id/participants` | Member | List circle participants |
| `DELETE` | `/api/events/:id/participants/:memberId` | Organiser | Remove participant before draw |
| `POST/DELETE` | `/api/events/:id/exclusions` | Organiser | Add/remove directional or mutual exclusions |

## Secret Draw, Mission, Discovery & Wishlist
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/events/:id/draw/validate` | Organiser | Validate matching constraint feasibility |
| `POST` | `/api/events/:id/draw` | Organiser | Transactional cryptographic draw + publish |
| `POST` | `/api/events/:id/draw/reset` | Organiser | Audited reset (invalidates stale chats & notifies) |
| `GET` | `/api/events/:id/my-recipient` | Member | Scoped Recipient Gift Intelligence & recommendations |
| `GET/PATCH` | `/api/events/:id/my-gift-progress` | Member | Track 7-stage gift preparation status |
| `GET` | `/api/discovery/cards` | Auth | Active swipe discovery cards & gift personality |
| `POST` | `/api/preferences` | Auth | Save swipe preference & recompute personality |
| `GET` | `/api/preferences/me` | Auth | Own saved preferences |
| `GET` | `/api/preferences/personality` | Auth | Own computed gift personality |
| `GET/POST` | `/api/wishlist` | Auth | List or add wishlist items |
| `PATCH/DELETE` | `/api/wishlist/:id` | Auth | Update, reorder, change visibility, or delete item |
| `GET/POST/DELETE` | `/api/constraints` | Auth | Manage avoid list, colours, brands, sizes, dietary notes |

## Anonymous Messaging, Mystery, Reveal & Memories
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/events/:id/conversations` | Member | Separate My Recipient & My Santa conversation summaries |
| `GET/POST` | `/api/conversations/:id/messages` | Participant | Read or send anonymous messages (strict zero-leak DTOs) |
| `POST` | `/api/conversations/:id/read` | Participant | Mark unread messages read |
| `POST` | `/api/events/:id/clues` | Member | Submit a mystery clue for your recipient |
| `GET` | `/api/events/:id/my-clues` | Member | Retrieve released clues from your Santa |
| `POST/GET` | `/api/events/:id/guess` & `/my-guess` | Member | Predict your Secret Santa with optional confidence & lock |
| `GET/POST` | `/api/events/:id/challenges` | Member | List & complete daily Advent challenges |
| `GET` | `/api/events/:id/leaderboard` | Member | Privacy-respecting playful leaderboard |
| `GET` | `/api/events/:id/reveal-status` | Member | Server-authoritative reveal countdown & eligibility |
| `POST` | `/api/events/:id/reveal/start` | Organiser | Trigger Grand Reveal |
| `GET` | `/api/events/:id/my-santa` | Member | Returns Santa ONLY when server-authorised (`403` early) |
| `POST` | `/api/events/:id/appreciation` | Member | Send thank-you message post-reveal |
| `GET/POST/PATCH/DELETE` | `/api/events/:id/memories` | Member | Private circle photo gallery & reactions |
| `GET` | `/api/events/:id/wrapped` | Member | Personalised Christmas Wrapped summary |

## Notifications, Organiser & Admin
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/events/:id/organiser` | Organiser | Aggregate readiness, controls & analytics (no secrets) |
| `POST` | `/api/events/:id/announcements` | Organiser | Broadcast circle announcement |
| `POST` | `/api/events/:id/reminders` | Organiser | Send discovery or gift preparation reminders |
| `GET` | `/api/notifications` | Auth | List notifications & unread count |
| `PATCH` | `/api/notifications/:id/read` | Auth | Mark single notification read |
| `POST` | `/api/notifications/read-all` | Auth | Mark all notifications read |
| `POST` | `/api/push/subscribe` | Auth | Save Web Push subscription |
| `POST` | `/api/abuse-reports` | Auth | Report abusive messages or content |
| `GET/PATCH` | `/api/admin/statistics` | Admin | Operational KPIs, feature flags, categories & audit logs |
| `GET/PATCH` | `/api/admin/reports` & `/reports/:id` | Admin | Review & resolve moderation reports |


import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  isProductionEnvironment,
  isSupabaseConfigured,
} from "./supabase";
import { getDb, hydrateDb, newId, persistDb } from "@/lib/db/store";
import { signValue, verifySignedValue } from "@/lib/security/crypto";
import type { EventMember, Profile } from "@/types/domain";

// ============================================================================
// Server-Side Session & Authorization Guards (BRD Section 18.1)
// - Never trusts client-provided role claims.
// - Strictly disables development demo cookie auth in production builds.
// ============================================================================

export const DEV_SESSION_COOKIE = "tolaram_session";

const globalForSecret = globalThis as unknown as {
  __tolaramEphemeralSecret?: string;
};

function getSessionSecret(): string {
  if (process.env.APP_SESSION_SECRET && process.env.APP_SESSION_SECRET.length >= 16) {
    return process.env.APP_SESSION_SECRET;
  }
  const derivedSource =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (derivedSource) {
    return crypto
      .createHmac("sha256", derivedSource)
      .update("tolaram-secret-santa-session-key")
      .digest("hex");
  }
  if (!globalForSecret.__tolaramEphemeralSecret) {
    globalForSecret.__tolaramEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSecret.__tolaramEphemeralSecret;
}

export function sanitizeProfileForClient(
  profile: Profile | null
): Omit<Profile, "dev_password_hash"> | null {
  if (!profile) return null;
  const copy = { ...profile };
  delete copy.dev_password_hash;
  return copy;
}

export function createDevSessionToken(profileId: string): string {
  if (isProductionEnvironment()) {
    throw new Error("Development session tokens are forbidden in production.");
  }
  return signValue(profileId, getSessionSecret());
}

/**
 * Resolves the currently authenticated user's Profile on the server.
 * Supports Supabase Auth (primary) and development-only signed cookie sessions.
 */
export async function getCurrentProfile(
  overrideProfileId?: string
): Promise<Profile | null> {
  const db = await hydrateDb();

  // Used exclusively inside automated Vitest integration tests
  if (overrideProfileId && process.env.VITEST) {
    const found = db.profiles.find(
      (p) => p.id === overrideProfileId && !p.is_suspended
    );
    return found ?? null;
  }

  // 1. Supabase Auth session (production & staging)
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        let profile = db.profiles.find((p) => p.auth_user_id === user.id);
        if (!profile) {
          const now = new Date().toISOString();
          profile = {
            id: newId("prof"),
            auth_user_id: user.id,
            email: user.email,
            display_name:
              (user.user_metadata?.full_name as string) ||
              user.email?.split("@")[0] ||
              "Friend",
            avatar_url: (user.user_metadata?.avatar_url as string) || null,
            nickname: null,
            bio: null,
            country_code: null,
            currency_code: "USD",
            timezone: "UTC",
            privacy_settings: {
              show_avatar_to_circle: true,
              show_wishlist_to_santa: true,
              allow_group_reveal_graph: true,
              allow_leaderboard: true,
              email_notifications: true,
              push_notifications: true,
            },
            onboarding_completed: false,
            is_suspended: false,
            created_at: now,
            updated_at: now,
          };
          db.profiles.push(profile);
          persistDb(db);
        }
        if (profile.is_suspended) return null;
        return profile;
      }
    }
  }

  // 2. Development-only signed session cookie (strictly disabled in production)
  if (isProductionEnvironment()) {
    return null;
  }

  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(DEV_SESSION_COOKIE)?.value;
    if (!rawCookie) return null;

    const profileId = verifySignedValue(rawCookie, getSessionSecret());
    if (!profileId) return null;

    const profile = db.profiles.find(
      (p) => p.id === profileId && !p.is_suspended
    );
    return profile ?? null;
  } catch {
    return null;
  }
}

export function isUserPlatformAdmin(profileId: string): boolean {
  const db = getDb();
  return db.platform_roles.some(
    (r) =>
      r.user_id === profileId &&
      r.role === "PLATFORM_ADMIN" &&
      r.revoked_at === null
  );
}

export function getActiveEventMember(
  eventId: string,
  profileId: string
): EventMember | null {
  const db = getDb();
  const member = db.event_members.find(
    (m) =>
      m.event_id === eventId &&
      m.user_id === profileId &&
      (m.membership_status === "JOINED" || m.membership_status === "CONFIRMED")
  );
  return member ?? null;
}

export function isEventOrganiser(eventId: string, profileId: string): boolean {
  const member = getActiveEventMember(eventId, profileId);
  return member?.role === "ORGANISER";
}

export function jsonError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    { error: message, ...extra },
    {
      status,
      headers: { "Cache-Control": "no-store, private" },
    }
  );
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}


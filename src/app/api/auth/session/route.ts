import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createDevSessionToken,
  DEV_SESSION_COOKIE,
  getCurrentProfile,
  isUserPlatformAdmin,
  jsonError,
  jsonOk,
  sanitizeProfileForClient,
} from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isProductionEnvironment,
  isSupabaseConfigured,
} from "@/lib/auth/supabase";
import { hydrateDb, newId, saveDb } from "@/lib/db/store";
import { hashDevPassword, verifyDevPassword } from "@/lib/security/crypto";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { Profile } from "@/types/domain";

export async function GET() {
  const profile = await getCurrentProfile();
  const supabaseEnabled = isSupabaseConfigured();

  return jsonOk({
    authenticated: Boolean(profile),
    profile: sanitizeProfileForClient(profile),
    is_admin: profile ? isUserPlatformAdmin(profile.id) : false,
    mode: supabaseEnabled ? "supabase" : "local_dev",
  });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`auth:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many sign-in attempts. Please wait a moment.", 429);
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");

  // Production Supabase Email Magic Link / OTP sign-in
  if (isSupabaseConfigured() && action === "magic_link") {
    const email = sanitizePlainText(String(body.email || ""), 160).toLowerCase();
    if (!email || !email.includes("@")) {
      return jsonError("Please enter a valid email address.", 400);
    }
    const nextPath =
      typeof body.next === "string" && body.next.startsWith("/")
        ? body.next
        : "/home";
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError("Authentication service unavailable.", 503);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${appUrl}/api/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) return jsonError(error.message, 400);
    return jsonOk({
      sent: true,
      message: "Check your inbox for your Christmas Secret Santa sign-in link.",
    });
  }

  // Strictly block local development credentials in production builds
  if (isProductionEnvironment()) {
    return jsonError("Development authentication is disabled in production.", 403);
  }

  const db = await hydrateDb();
  let targetProfile: Profile | undefined;

  if (action === "password_login") {
    const identifier = sanitizePlainText(
      String(body.username || body.email || ""),
      160
    )
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    if (!identifier || !password) {
      return jsonError("Please enter both your username and password.", 400);
    }

    targetProfile = db.profiles.find(
      (p) =>
        !p.is_suspended &&
        (p.username?.toLowerCase() === identifier ||
          p.email?.toLowerCase() === identifier)
    );

    if (!targetProfile || !verifyDevPassword(password, targetProfile.dev_password_hash)) {
      const userRl = checkRateLimit(`auth-fail:${identifier}`, 10, 5 * 60_000);
      if (!userRl.allowed) {
        return jsonError(
          `Too many failed login attempts for this account. Try again in ${userRl.retryAfterSeconds}s.`,
          429
        );
      }
      return jsonError("Invalid username or password. Please try again.", 401);
    }
  } else if (action === "register_joinee") {
    const rawIdentifier = sanitizePlainText(String(body.username || ""), 120)
      .trim()
      .toLowerCase();
    const displayName = sanitizePlainText(String(body.display_name || ""), 80);
    const password = String(body.password || "");

    if (rawIdentifier.length < 3) {
      return jsonError("Username or email must be at least 3 characters.", 400);
    }
    if (/\s/.test(rawIdentifier)) {
      return jsonError(
        "Username cannot contain spaces. Use letters, numbers, dots, underscores, or an email address.",
        400
      );
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier);
    if (!isEmail && !/^[a-z0-9._-]+$/.test(rawIdentifier)) {
      return jsonError(
        "Username may only contain letters, numbers, dots (.), underscores (_), hyphens (-), or be a valid email address.",
        400
      );
    }

    if (displayName.length < 2) {
      return jsonError("Please enter your full name or display name.", 400);
    }
    if (password.length < 6) {
      return jsonError("Password must be at least 6 characters.", 400);
    }

    const username = isEmail ? rawIdentifier.split("@")[0] : rawIdentifier;
    const email = isEmail ? rawIdentifier : `${rawIdentifier}@tolaram.christmas`;

    const exists = db.profiles.some(
      (p) =>
        p.username?.toLowerCase() === rawIdentifier ||
        p.username?.toLowerCase() === username ||
        p.email?.toLowerCase() === email
    );
    if (exists) {
      return jsonError(
        "An account with that username or email already exists. Try signing in instead.",
        409
      );
    }

    const now = new Date().toISOString();
    targetProfile = {
      id: newId("prof"),
      auth_user_id: newId("auth"),
      username: rawIdentifier,
      email,
      dev_password_hash: hashDevPassword(password),
      display_name: displayName,
      avatar_url: null,
      nickname: displayName.split(" ")[0],
      bio: null,
      country_code: null,
      currency_code: "INR",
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
    db.profiles.push(targetProfile);

    // Automatically add new joinee to any open Christmas Secret Santa registration event
    const openEvent = db.events.find((e) => e.status === "REGISTRATION_OPEN");
    if (openEvent) {
      db.event_members.push({
        id: newId("mem"),
        event_id: openEvent.id,
        user_id: targetProfile.id,
        role: "PARTICIPANT",
        membership_status: "CONFIRMED",
        joined_at: now,
        confirmed_at: now,
        discovery_completed: false,
        created_at: now,
        updated_at: now,
      });
    }
    await saveDb();
  } else {
    return jsonError("Unsupported authentication action.", 400);
  }

  const token = createDevSessionToken(targetProfile.id);
  const res = NextResponse.json({
    authenticated: true,
    profile: sanitizeProfileForClient(targetProfile),
    is_admin: isUserPlatformAdmin(targetProfile.id),
  });
  res.cookies.set(DEV_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}

export async function DELETE() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
  }
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);
  return jsonOk({ logged_out: true });
}

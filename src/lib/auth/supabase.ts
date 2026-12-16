import { cookies } from "next/headers";

// ============================================================================
// Lightweight Native-Fetch Supabase Auth & REST Client
// 100% compatible with Supabase Auth (GoTrue), PostgREST, and Storage APIs
// without heavy client bundle dependencies.
// ============================================================================

export const SUPABASE_ACCESS_COOKIE = "sb-access-token";
export const SUPABASE_REFRESH_COOKIE = "sb-refresh-token";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.ENABLE_SUPABASE_AUTH === "true" &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isProductionEnvironment(): boolean {
  return process.env.APPLICATION_ENVIRONMENT === "production";
}

export interface SupabaseAuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

/**
 * Session-scoped Supabase Auth client using standard GoTrue REST endpoints.
 */
export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();

  return {
    auth: {
      async getUser(): Promise<{ data: { user: SupabaseAuthUser | null } }> {
        const accessToken = cookieStore.get(SUPABASE_ACCESS_COOKIE)?.value;
        if (!accessToken) return { data: { user: null } };

        try {
          const res = await fetch(`${url}/auth/v1/user`, {
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${accessToken}`,
            },
            cache: "no-store",
          });
          if (!res.ok) return { data: { user: null } };
          const user = (await res.json()) as SupabaseAuthUser;
          return { data: { user } };
        } catch {
          return { data: { user: null } };
        }
      },

      async signInWithOtp(params: {
        email: string;
        options?: { emailRedirectTo?: string };
      }): Promise<{ error: { message: string } | null }> {
        try {
          const res = await fetch(`${url}/auth/v1/otp`, {
            method: "POST",
            headers: {
              apikey: anonKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: params.email,
              create_user: true,
              gotrue_meta_security: {},
              ...(params.options?.emailRedirectTo
                ? { redirect_to: params.options.emailRedirectTo }
                : {}),
            }),
          });
          if (!res.ok) {
            const err = (await res.json().catch(() => ({}))) as {
              msg?: string;
              error_description?: string;
            };
            return {
              error: {
                message:
                  err.msg || err.error_description || "Failed to send magic link.",
              },
            };
          }
          return { error: null };
        } catch {
          return { error: { message: "Could not reach Supabase Auth service." } };
        }
      },

      async exchangeCodeForSession(
        code: string
      ): Promise<{ error: { message: string } | null }> {
        try {
          const res = await fetch(`${url}/auth/v1/token?grant_type=pkce`, {
            method: "POST",
            headers: {
              apikey: anonKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ auth_code: code }),
          });
          if (!res.ok) {
            return { error: { message: "Failed to exchange OAuth code." } };
          }
          const session = (await res.json()) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
          };
          if (session.access_token) {
            cookieStore.set(SUPABASE_ACCESS_COOKIE, session.access_token, {
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
              path: "/",
              maxAge: session.expires_in ?? 3600,
            });
          }
          if (session.refresh_token) {
            cookieStore.set(SUPABASE_REFRESH_COOKIE, session.refresh_token, {
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
              path: "/",
              maxAge: 60 * 60 * 24 * 30,
            });
          }
          return { error: null };
        } catch {
          return { error: { message: "Network error during OAuth exchange." } };
        }
      },

      async signOut(): Promise<void> {
        const accessToken = cookieStore.get(SUPABASE_ACCESS_COOKIE)?.value;
        if (accessToken) {
          await fetch(`${url}/auth/v1/logout`, {
            method: "POST",
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${accessToken}`,
            },
          }).catch(() => {});
        }
        try {
          cookieStore.delete(SUPABASE_ACCESS_COOKIE);
          cookieStore.delete(SUPABASE_REFRESH_COOKIE);
        } catch {
          // Ignore if headers are read-only
        }
      },
    },
  };
}

/**
 * Server-only privileged Supabase PostgREST helper (Service Role).
 * NEVER import this into client components.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return {
    async rest<T = unknown>(
      tablePath: string,
      init?: RequestInit
    ): Promise<{ data: T | null; error: string | null }> {
      try {
        const res = await fetch(`${url}/rest/v1/${tablePath}`, {
          ...init,
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
            Prefer: "return=representation",
            ...(init?.headers || {}),
          },
          cache: "no-store",
        });
        if (!res.ok) {
          return { data: null, error: await res.text() };
        }
        return { data: (await res.json()) as T, error: null };
      } catch (e) {
        return { data: null, error: (e as Error).message };
      }
    },
  };
}

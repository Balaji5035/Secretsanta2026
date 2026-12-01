"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Gift, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";

function AuthFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/home";
  const initialTab = searchParams.get("mode") === "register" ? "register" : "login";

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [authMode, setAuthMode] = useState<"supabase" | "local_dev">("local_dev");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAuthMode(data.mode || "local_dev");
        if (data.authenticated) {
          router.replace(nextPath);
        }
      })
      .catch(() => { });
  }, [nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const payload =
        authMode === "supabase"
          ? { action: "magic_link", email: username, next: nextPath }
          : tab === "login"
            ? { action: "password_login", username, password }
            : {
              action: "register_joinee",
              username,
              display_name: displayName,
              password,
            };

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed. Please check your credentials.");
        return;
      }

      if (data.sent) {
        setMessage(data.message);
      } else if (data.authenticated) {
        const dest =
          tab === "register" && !nextPath.startsWith("/join/")
            ? "/onboarding?next=/discover"
            : nextPath;
        router.push(dest);
      }
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-cream flex flex-col justify-center items-center p-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="h-10 w-10 rounded-2xl bg-forest-700 text-festive-gold flex items-center justify-center shadow-soft">
              <Gift className="h-5 w-5" />
            </div>
            <span className="font-serif text-3xl font-bold text-forest-700">
              likewise.
            </span>
          </Link>
          <p className="text-sm text-ink-muted">
            Christmas Secret Santa 2026 — Sign in as Admin or Joinee
          </p>
        </div>

        <Card className="p-6 space-y-5">
          {authMode === "local_dev" && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-cream-beige/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-semibold transition-all ${tab === "login"
                    ? "bg-forest-700 text-white shadow-soft"
                    : "text-ink-muted hover:text-ink"
                  }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-semibold transition-all ${tab === "register"
                    ? "bg-forest-700 text-white shadow-soft"
                    : "text-ink-muted hover:text-ink"
                  }`}
              >
                New Joinee Sign Up
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && authMode === "local_dev" && (
              <Input
                label="Your Full Name"
                required
                placeholder="e.g. Priya Sharma"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            )}

            <Input
              label={authMode === "supabase" ? "Email address" : "Username or Email"}
              required
              placeholder={authMode === "supabase" ? "you@example.com" : "e.g. admin or rohan"}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            {authMode === "local_dev" && (
              <Input
                label="Password"
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}

            {error && (
              <p role="alert" className="text-xs text-festive-red bg-festive-red/10 rounded-xl p-3">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-xs text-forest-700 bg-forest-50 rounded-xl p-3">
                {message}
              </p>
            )}

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {tab === "register" ? (
                <>
                  <UserPlus className="h-4 w-4" /> Join Christmas Secret Santa
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" /> Sign In
                </>
              )}
            </Button>
          </form>

          {/* Sign-up guidance (no fake test credentials exposed on deployed site) */}
          {authMode === "local_dev" && (
            <div className="pt-3 border-t border-forest-700/10 text-center space-y-1">
              <p className="text-xs text-ink-muted">
                {tab === "login"
                  ? "First time joining our Christmas Secret Santa?"
                  : "Already registered for Christmas Secret Santa?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab(tab === "login" ? "register" : "login");
                    setError(null);
                  }}
                  className="font-semibold text-forest-700 hover:underline"
                >
                  {tab === "login" ? "Create your joinee account" : "Sign in here"}
                </button>
              </p>
            </div>
          )}
        </Card>

        <p className="text-center text-xs text-ink-muted flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-forest-500" />
          Secret Santa assignments remain private & encrypted
        </p>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-cream" />}>
      <AuthFormInner />
    </Suspense>
  );
}

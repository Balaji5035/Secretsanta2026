"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HelpCircle, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { SantaEmblem } from "@/components/features/ChristmasEffects";

function AuthFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";
  const initialTab = searchParams.get("mode") === "register" ? "register" : "login";

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [authMode, setAuthMode] = useState<"supabase" | "local_dev">("local_dev");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAuthMode(data.mode || "local_dev");
        if (data.authenticated) {
          const fallback = data.is_admin
            ? "/events/evt-christmas-2026/organiser"
            : "/home";
          router.replace(nextPath || fallback);
        }
      })
      .catch(() => {});
  }, [nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const payload =
        authMode === "supabase"
          ? { action: "magic_link", email: username, next: nextPath || "/home" }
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
        if (data.is_admin) {
          router.push("/events/evt-christmas-2026/organiser");
        } else if (tab === "register" && !nextPath.startsWith("/join/")) {
          router.push("/onboarding?next=/discover");
        } else {
          router.push(nextPath || "/home");
        }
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
          <Link href="/" className="inline-flex flex-col items-center gap-2">
            <SantaEmblem size="lg" />
            <span className="font-serif text-3xl font-bold text-forest-700">
              Tolaram Secret Santa
            </span>
          </Link>
          <p className="text-sm text-ink-muted">
            ❄️ Christmas 2026 — Participant & Admin Sign In
          </p>
        </div>

        <Card className="p-6 space-y-5 border-forest-700/20 shadow-elevated">
          {authMode === "local_dev" && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-cream-beige p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                  tab === "login"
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
                className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                  tab === "register"
                    ? "bg-forest-700 text-white shadow-soft"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                New Participant Sign Up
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
              placeholder={
                authMode === "supabase"
                  ? "you@tolaram.com"
                  : tab === "register"
                    ? "e.g. priya or priya@tolaram.com (no spaces)"
                    : "Enter your username or email"
              }
              hint={
                tab === "register" && authMode === "local_dev"
                  ? "Remember this exact username/email to sign back in later."
                  : undefined
              }
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            {authMode === "local_dev" && (
              <div className="space-y-1.5">
                <Input
                  label="Password"
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {tab === "login" && (
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => setShowForgotHelp((v) => !v)}
                      className="text-xs font-medium text-forest-700 hover:underline inline-flex items-center gap-1"
                    >
                      <HelpCircle className="h-3.5 w-3.5" /> Forgot password?
                    </button>
                  </div>
                )}
              </div>
            )}

            {showForgotHelp && (
              <div className="rounded-2xl bg-cream-beige p-3.5 text-xs text-ink space-y-1">
                <p className="font-semibold text-forest-700">Need a Password Reset?</p>
                <p className="text-ink-muted leading-relaxed">
                  Please contact your <strong>Tolaram Secret Santa Admin</strong> with your
                  username. Admin can reset your password instantly from the Admin Control
                  Center and share a temporary password with you.
                </p>
              </div>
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
                  <UserPlus className="h-4 w-4" /> Join Tolaram Secret Santa 🎅
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" /> Sign In
                </>
              )}
            </Button>
          </form>

          {authMode === "local_dev" && (
            <div className="pt-3 border-t border-forest-700/10 text-center">
              <p className="text-xs text-ink-muted">
                {tab === "login"
                  ? "New to Tolaram Secret Santa 2026?"
                  : "Already registered?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab(tab === "login" ? "register" : "login");
                    setError(null);
                  }}
                  className="font-semibold text-forest-700 hover:underline"
                >
                  {tab === "login" ? "Create participant account" : "Sign in here"}
                </button>
              </p>
            </div>
          )}
        </Card>

        <p className="text-center text-xs text-ink-muted flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-forest-600" />
          🎅 Tolaram Secret Santa 2026 · Private & Secure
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

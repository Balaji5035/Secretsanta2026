"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Compass,
  Gift,
  Home,
  MessageCircle,
  Moon,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Avatar } from "@/components/ui/primitives";
import type { Profile } from "@/types/domain";

/**
 * Simplified Christmas Secret Santa 2026 App Shell:
 * - No "Create a Circle" clutter for joinees
 * - Clean 5-tab mobile nav: Home, My Vibe, Mission, Chat, Profile
 * - Clean Desktop sidebar with Organiser/Admin links visible ONLY to Admin
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [eventId, setEventId] = useState<string>("evt-christmas-2026");
  const [dark, setDark] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("likewise_theme");
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = await res.json();
        if (!data.authenticated) {
          router.replace(`/auth?next=${encodeURIComponent(pathname || "/home")}`);
          return;
        }
        setProfile(data.profile);
        setIsAdmin(Boolean(data.is_admin));

        const [evRes, notifRes] = await Promise.all([
          fetch("/api/events", { cache: "no-store" }),
          fetch("/api/notifications", { cache: "no-store" }),
        ]);
        if (evRes.ok) {
          const evData = await evRes.json();
          if (evData.events?.length > 0) {
            setEventId(evData.events[0].id);
          }
        }
        if (notifRes.ok) {
          const nData = await notifRes.json();
          setUnreadNotifs(nData.unread_count || 0);
        }
      } finally {
        setLoading(false);
      }
    }
    loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("likewise_theme", next ? "dark" : "light");
  };

  const mobileNavItems = [
    { label: "Home", href: "/home", icon: Home, match: (p: string) => p === "/home" },
    {
      label: "My Vibe",
      href: "/discover",
      icon: Compass,
      match: (p: string) => p.startsWith("/discover") || p.startsWith("/wishlist"),
    },
    {
      label: "Mission",
      href: `/events/${eventId}/mission`,
      icon: Gift,
      match: (p: string) => p.includes("/mission") || p.includes("/secret"),
    },
    {
      label: "Chat",
      href: `/events/${eventId}/chat`,
      icon: MessageCircle,
      match: (p: string) => p.includes("/chat") || p.includes("/mystery"),
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
      match: (p: string) => p.startsWith("/profile") || p.startsWith("/notifications"),
    },
  ];

  const desktopNavItems = [
    { label: "Home", href: "/home", icon: Home, match: (p: string) => p === "/home" },
    { label: "Discover My Vibe", href: "/discover", icon: Compass, match: (p: string) => p.startsWith("/discover") },
    { label: "My Wishlist", href: "/wishlist", icon: Gift, match: (p: string) => p.startsWith("/wishlist") },
    { label: "Secret Mission", href: `/events/${eventId}/mission`, icon: Sparkles, match: (p: string) => p.includes("/mission") },
    { label: "Anonymous Chat", href: `/events/${eventId}/chat`, icon: MessageCircle, match: (p: string) => p.includes("/chat") },
    { label: "Guess Your Santa", href: `/events/${eventId}/mystery`, icon: Search, match: (p: string) => p.includes("/mystery") },
    { label: "Grand Reveal", href: `/events/${eventId}/reveal`, icon: Gift, match: (p: string) => p.includes("/reveal") },
  ];

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-cream">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-forest-700 text-festive-gold flex items-center justify-center animate-pulse">
            <Gift className="h-6 w-6" />
          </div>
          <p className="font-serif text-lg text-forest-700 dark:text-cream">
            likewise.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-cream">
      {/* Clean Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-forest-700 text-cream p-5 justify-between">
        <div className="space-y-6">
          <Link href="/home" className="flex items-center gap-2.5 px-2">
            <div className="h-9 w-9 rounded-xl bg-cream/15 text-festive-gold flex items-center justify-center">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="font-serif text-xl font-bold tracking-tight text-white">
                likewise.
              </div>
              <div className="text-[10px] uppercase tracking-widest text-festive-gold">
                Secret Santa 2026
              </div>
            </div>
          </Link>

          <nav className="space-y-1" aria-label="Main navigation">
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname || "");
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-cream text-forest-700 shadow-soft"
                      : "text-cream/80 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            <Link
              href="/notifications"
              className={cn(
                "flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                pathname === "/notifications"
                  ? "bg-cream text-forest-700"
                  : "text-cream/80 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="flex items-center gap-3">
                <Bell className="h-4 w-4" />
                Notifications
              </span>
              {unreadNotifs > 0 && (
                <span className="rounded-full bg-festive-red text-white text-[11px] px-2 py-0.5 font-semibold">
                  {unreadNotifs}
                </span>
              )}
            </Link>

            {isAdmin && (
              <div className="pt-3 mt-3 border-t border-white/15 space-y-1">
                <p className="px-3 text-[10px] uppercase tracking-widest text-festive-gold/80 font-semibold">
                  Admin Controls
                </p>
                <Link
                  href={`/events/${eventId}/organiser`}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    pathname?.includes("/organiser")
                      ? "bg-festive-gold text-forest-900"
                      : "text-festive-gold/90 hover:bg-white/10"
                  )}
                >
                  <Settings className="h-4 w-4" />
                  Santa Draw & Setup
                </Link>
                <Link
                  href="/admin"
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    pathname?.startsWith("/admin")
                      ? "bg-festive-gold text-forest-900"
                      : "text-festive-gold/90 hover:bg-white/10"
                  )}
                >
                  <Shield className="h-4 w-4" />
                  Admin Portal
                </Link>
              </div>
            )}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/15 pt-4">
          {profile && (
            <Link
              href="/profile"
              className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white/10 transition-colors"
            >
              <Avatar name={profile.display_name} src={profile.avatar_url} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">
                  {profile.display_name}
                </p>
                <p className="text-[11px] text-festive-gold truncate">
                  {isAdmin ? "Santa Admin" : "Secret Santa Joinee"}
                </p>
              </div>
            </Link>
          )}
          <button
            onClick={toggleDark}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 py-2 text-xs text-cream hover:bg-white/15"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {dark ? "Warm Cream Mode" : "Midnight Forest Mode"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-forest-700/10 px-4 h-14 flex items-center justify-between">
          <Link href="/home" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-forest-700 text-festive-gold flex items-center justify-center">
              <Gift className="h-4 w-4" />
            </div>
            <span className="font-serif text-lg font-bold text-forest-700 dark:text-cream">
              likewise.
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link
                href={`/events/${eventId}/organiser`}
                aria-label="Admin Organiser Controls"
                className="h-9 px-3 rounded-full bg-festive-gold text-forest-900 text-xs font-semibold flex items-center gap-1"
              >
                <Settings className="h-3.5 w-3.5" /> Admin
              </Link>
            )}
            <button
              onClick={toggleDark}
              aria-label="Toggle dark mode"
              className="h-9 w-9 rounded-full surface-card flex items-center justify-center text-ink-muted"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative h-9 w-9 rounded-full surface-card flex items-center justify-center text-ink"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-festive-red text-[10px] text-white font-bold flex items-center justify-center px-1">
                  {unreadNotifs}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-cream-surface/95 backdrop-blur-lg border-t border-forest-700/10 px-2 pt-2 pb-safe"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname || "");
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[11px] font-medium transition-colors",
                  active
                    ? "text-forest-700 dark:text-festive-gold bg-forest-700/8 dark:bg-white/10"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Compass,
  Eye,
  Gift,
  Home,
  KeyRound,
  LogOut,
  MessageCircle,
  Moon,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Avatar } from "@/components/ui/primitives";
import { SantaEmblem } from "@/components/features/ChristmasEffects";
import type { Profile } from "@/types/domain";

/**
 * Tolaram Secret Santa 2026 App Shell — Strictly Segregated Admin vs Participant Views:
 * - Admin sees ONLY Admin Control Center, Matches & Gift Tracker, Participants & Password Reset, Moderation Portal, Profile/Logout.
 * - Participant sees ONLY Home, My Vibe, Wishlist, Secret Mission, Anonymous Chat, Guess Santa, Grand Reveal, Notifications, Profile.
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
    const savedTheme = localStorage.getItem("tolaram_theme");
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

  useEffect(() => {
    const match = pathname?.match(/^\/events\/([^/]+)/);
    if (match && match[1] && match[1] !== "new") {
      setEventId(match[1]);
    }
  }, [pathname]);

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("tolaram_theme", next ? "dark" : "light");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/auth");
  };

  const adminDesktopNav = [
    {
      label: "Admin Control Center",
      href: `/events/${eventId}/organiser`,
      icon: Settings,
      match: (p: string) => p.includes("/organiser"),
    },
    {
      label: "Matches & Gift Tracker",
      href: `/events/${eventId}/organiser#matches`,
      icon: Eye,
      match: () => false,
    },
    {
      label: "Participants & Passwords",
      href: `/events/${eventId}/organiser#participants`,
      icon: KeyRound,
      match: () => false,
    },
    {
      label: "Moderation & Audit",
      href: "/admin",
      icon: Shield,
      match: (p: string) => p.startsWith("/admin"),
    },
    {
      label: "Admin Profile",
      href: "/profile",
      icon: User,
      match: (p: string) => p.startsWith("/profile"),
    },
  ];

  const participantDesktopNav = [
    { label: "Home", href: "/home", icon: Home, match: (p: string) => p === "/home" },
    { label: "Discover My Vibe", href: "/discover", icon: Compass, match: (p: string) => p.startsWith("/discover") },
    { label: "My Wishlist", href: "/wishlist", icon: Gift, match: (p: string) => p.startsWith("/wishlist") },
    { label: "Secret Mission", href: `/events/${eventId}/mission`, icon: Sparkles, match: (p: string) => p.includes("/mission") },
    { label: "Anonymous Chat", href: `/events/${eventId}/chat`, icon: MessageCircle, match: (p: string) => p.includes("/chat") },
    { label: "Guess Your Santa", href: `/events/${eventId}/mystery`, icon: Search, match: (p: string) => p.includes("/mystery") },
    { label: "Grand Reveal", href: `/events/${eventId}/reveal`, icon: Gift, match: (p: string) => p.includes("/reveal") },
  ];

  const mobileNavItems = isAdmin
    ? [
        { label: "Controls", href: `/events/${eventId}/organiser`, icon: Settings, match: (p: string) => p.includes("/organiser") },
        { label: "Matches", href: `/events/${eventId}/organiser#matches`, icon: Eye, match: () => false },
        { label: "Users", href: `/events/${eventId}/organiser#participants`, icon: Users, match: () => false },
        { label: "Audit", href: "/admin", icon: Shield, match: (p: string) => p.startsWith("/admin") },
        { label: "Profile", href: "/profile", icon: User, match: (p: string) => p.startsWith("/profile") },
      ]
    : [
        { label: "Home", href: "/home", icon: Home, match: (p: string) => p === "/home" },
        { label: "My Vibe", href: "/discover", icon: Compass, match: (p: string) => p.startsWith("/discover") || p.startsWith("/wishlist") },
        { label: "Mission", href: `/events/${eventId}/mission`, icon: Gift, match: (p: string) => p.includes("/mission") || p.includes("/secret") },
        { label: "Chat", href: `/events/${eventId}/chat`, icon: MessageCircle, match: (p: string) => p.includes("/chat") || p.includes("/mystery") },
        { label: "Profile", href: "/profile", icon: User, match: (p: string) => p.startsWith("/profile") || p.startsWith("/notifications") },
      ];

  const desktopNavItems = isAdmin ? adminDesktopNav : participantDesktopNav;
  const homeDestination = isAdmin ? `/events/${eventId}/organiser` : "/home";

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-cream">
        <div className="flex flex-col items-center gap-3">
          <SantaEmblem size="lg" />
          <p className="font-serif text-lg font-bold text-forest-700 dark:text-cream">
            Tolaram Secret Santa
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-cream">
      {/* Desktop Crimson Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-gradient-to-b from-forest-700 via-forest-800 to-forest-900 text-white p-5 justify-between shadow-elevated z-30">
        <div className="space-y-6">
          <Link href={homeDestination} className="flex items-center gap-2.5 px-1">
            <SantaEmblem size="sm" />
            <div>
              <div className="font-serif text-lg font-bold tracking-tight text-white leading-tight">
                Tolaram Santa
              </div>
              <div className="text-[10px] uppercase tracking-widest text-festive-gold">
                {isAdmin ? "Admin Workspace" : "❄️ Christmas 2026"}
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
                      ? "bg-cream text-forest-700 shadow-soft font-semibold"
                      : "text-white/85 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            {!isAdmin && (
              <Link
                href="/notifications"
                className={cn(
                  "flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  pathname === "/notifications"
                    ? "bg-cream text-forest-700 font-semibold"
                    : "text-white/85 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-3">
                  <Bell className="h-4 w-4" />
                  Notifications
                </span>
                {unreadNotifs > 0 && (
                  <span className="rounded-full bg-festive-gold text-forest-900 text-[11px] px-2 py-0.5 font-bold">
                    {unreadNotifs}
                  </span>
                )}
              </Link>
            )}
          </nav>
        </div>

        <div className="space-y-2.5 border-t border-white/15 pt-4">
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
                  {isAdmin ? "Admin (Non-Participant)" : "Secret Santa Participant"}
                </p>
              </div>
            </Link>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={toggleDark}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs text-white hover:bg-white/15"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {dark ? "Snow" : "Night"}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs text-white hover:bg-white/20"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Mobile Festive Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-forest-700 text-white px-4 h-14 flex items-center justify-between shadow-soft">
          <Link href={homeDestination} className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">🎅</span>
            <span className="font-serif text-lg font-bold text-white">
              Tolaram Santa
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDark}
              aria-label="Toggle dark mode"
              className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center text-white"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {!isAdmin && (
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative h-9 w-9 rounded-full bg-white/15 flex items-center justify-center text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-festive-gold text-[10px] text-forest-900 font-bold flex items-center justify-center px-1">
                    {unreadNotifs}
                  </span>
                )}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-cream-surface/95 backdrop-blur-lg border-t border-forest-700/15 px-2 pt-2 pb-safe"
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
                    ? "text-forest-700 dark:text-festive-gold bg-forest-700/10 dark:bg-white/10 font-semibold"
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

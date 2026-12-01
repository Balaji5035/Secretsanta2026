"use client";

import React, { use } from "react";
import Link from "next/link";
import { Gift, MessageCircle, Search, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export default function SecretHubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const cards = [
    {
      href: `/events/${id}/mission`,
      icon: Gift,
      title: "My Secret Mission",
      subtitle: "Recipient vibe, wishlist, recommendations & gift preparation tracker",
      accent: "bg-forest-700 text-cream",
    },
    {
      href: `/events/${id}/chat`,
      icon: MessageCircle,
      title: "Anonymous Conversations",
      subtitle: "Separate private tabs for your Recipient and your own Secret Santa",
      accent: "bg-cream-surface text-ink",
    },
    {
      href: `/events/${id}/mystery`,
      icon: Search,
      title: "Clues & Guess Your Santa",
      subtitle: "Review mystery clues from your Santa and lock in your prediction",
      accent: "bg-cream-surface text-ink",
    },
    {
      href: `/events/${id}/reveal`,
      icon: Sparkles,
      title: "Grand Reveal",
      subtitle: "Countdown & animated digital gift box when reveal opens",
      accent: "bg-cream-beige text-ink",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-forest-500">
          Confidential Space
        </p>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream mt-1">
          Secretly Yours Hub
        </h1>
        <p className="text-sm text-ink-muted">
          Everything here is scoped strictly to your private Secret Santa role.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.title} href={c.href} className="group block">
              <Card
                className={`h-full p-6 space-y-3 group-hover:shadow-elevated transition-all ${c.accent}`}
              >
                <div className="h-11 w-11 rounded-2xl bg-festive-gold/20 text-festive-gold flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-2xl font-bold">{c.title}</h2>
                <p className="text-sm opacity-80 leading-relaxed">{c.subtitle}</p>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}


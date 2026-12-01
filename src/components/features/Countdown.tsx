"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

/**
 * Dynamic Event Countdown (BRD FR-017)
 * Presentation-only timer synced with server_now offset; never authorises reveal.
 */
export function Countdown({
  targetIso,
  serverNowIso,
  label,
  compact = false,
}: {
  targetIso: string;
  serverNowIso?: string;
  label?: string;
  compact?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    const base = serverNowIso ? new Date(serverNowIso).getTime() : Date.now();
    return Math.max(0, new Date(targetIso).getTime() - base);
  });

  useEffect(() => {
    const offset = serverNowIso
      ? new Date(serverNowIso).getTime() - Date.now()
      : 0;

    const tick = () => {
      const serverNow = Date.now() + offset;
      setRemainingMs(Math.max(0, new Date(targetIso).getTime() - serverNow));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso, serverNowIso]);

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-700 dark:text-festive-gold">
        <Clock className="h-3.5 w-3.5" />
        {totalSec === 0
          ? "It's time!"
          : `${days}d ${hours}h ${mins}m`}
      </span>
    );
  }

  const units = [
    { v: days, l: "Days" },
    { v: hours, l: "Hours" },
    { v: mins, l: "Min" },
    { v: secs, l: "Sec" },
  ];

  return (
    <div className="space-y-2">
      {label && (
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          {label}
        </p>
      )}
      <div className="grid grid-cols-4 gap-2">
        {units.map((u) => (
          <div
            key={u.l}
            className="rounded-2xl bg-forest-700 text-cream py-2.5 px-2 text-center shadow-soft"
          >
            <div className="font-serif text-xl sm:text-2xl font-bold tabular-nums">
              {String(u.v).padStart(2, "0")}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-cream/75">
              {u.l}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


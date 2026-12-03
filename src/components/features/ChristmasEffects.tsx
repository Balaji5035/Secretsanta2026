"use client";

import React from "react";

const FLAKES = [
  { left: "4%", size: 14, duration: 13, delay: 0 },
  { left: "11%", size: 18, duration: 16, delay: 2.2 },
  { left: "19%", size: 12, duration: 11, delay: 4.5 },
  { left: "27%", size: 20, duration: 18, delay: 1.1 },
  { left: "35%", size: 13, duration: 14, delay: 6.0 },
  { left: "44%", size: 16, duration: 15, delay: 3.1 },
  { left: "53%", size: 12, duration: 12, delay: 0.8 },
  { left: "62%", size: 19, duration: 17, delay: 5.2 },
  { left: "71%", size: 14, duration: 13, delay: 2.8 },
  { left: "79%", size: 17, duration: 16, delay: 7.4 },
  { left: "87%", size: 13, duration: 12, delay: 1.6 },
  { left: "94%", size: 16, duration: 15, delay: 4.1 },
];

/**
 * Lightweight, non-blocking falling snow overlay for Tolaram Secret Santa.
 * Automatically disabled when user prefers reduced motion.
 */
export function ChristmasSnowfall() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-40"
    >
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className="snowflake"
          style={{
            left: f.left,
            fontSize: `${f.size}px`,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

/** Festive animated Santa badge for hero banners & headers. */
export function SantaEmblem({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizes = {
    sm: "h-9 w-9 text-lg",
    md: "h-12 w-12 text-2xl",
    lg: "h-16 w-16 text-4xl",
  };
  return (
    <div
      aria-hidden="true"
      className={`rounded-2xl bg-gradient-to-br from-forest-600 to-forest-800 border-2 border-festive-gold/70 shadow-gold flex items-center justify-center shrink-0 santa-float ${sizes[size]}`}
    >
      🎅
    </div>
  );
}


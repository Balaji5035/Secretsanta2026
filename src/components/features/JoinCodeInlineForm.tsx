"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function JoinCodeInlineForm() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) return;
    // Allow pasting full /join/TOKEN URL or short join code
    const match = cleaned.match(/\/join\/([^/?#]+)/);
    const token = match ? match[1] : cleaned;
    router.push(`/join/${encodeURIComponent(token)}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-2 rounded-2xl surface-card p-2 shadow-soft"
    >
      <label htmlFor="join-code-input" className="sr-only">
        Enter circle join code or invite link
      </label>
      <input
        id="join-code-input"
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Have a join code? e.g. TOLARAM-2026"
        className="flex-1 bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none"
      />
      <Button type="submit" size="sm" variant="secondary">
        Join a Circle <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </form>
  );
}


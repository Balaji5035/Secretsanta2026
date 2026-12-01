"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/primitives";

/** Redirects directly to the active Christmas Secret Santa 2026 event for a simple single-exchange experience. */
export default function CirclesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    fetch("/api/events", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((d) => {
        const main =
          (d.events || []).find((e: { id: string }) => e.id === "evt-christmas-2026") ||
          (d.events || [])[0];
        router.replace(main ? `/events/${main.id}` : "/home");
      })
      .catch(() => router.replace("/home"));
  }, [router]);

  return <Skeleton className="h-64 w-full" />;
}

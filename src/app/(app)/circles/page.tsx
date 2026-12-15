"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Users } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import { EVENT_STATUS_LABELS } from "@/lib/domain/event-lifecycle";
import type { EventRecord } from "@/types/domain";

interface CircleListItem extends EventRecord {
  participant_count: number;
  unread_messages: number;
}

/**
 * Lists all Secret Santa circles for multi-circle participants, or redirects
 * directly when the user belongs to a single circle.
 */
export default function CirclesPage() {
  const router = useRouter();
  const [events, setEvents] = useState<CircleListItem[] | null>(null);

  useEffect(() => {
    fetch("/api/events", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((d) => {
        const list: CircleListItem[] = d.events || [];
        if (list.length === 0) {
          router.replace("/home");
          return;
        }
        if (list.length === 1) {
          router.replace(`/events/${list[0].id}`);
          return;
        }
        setEvents(list);
      })
      .catch(() => router.replace("/home"));
  }, [router]);

  if (!events) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-forest-600">
          Your Secret Santa Circles
        </p>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          All Circles ({events.length})
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {events.map((ev) => (
          <Card key={ev.id} className="p-5 space-y-3 border-forest-700/15">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold text-forest-700 dark:text-cream">
                  {ev.name}
                </h2>
                <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">{ev.description}</p>
              </div>
              <Badge tone={EVENT_STATUS_LABELS[ev.status].tone}>
                {EVENT_STATUS_LABELS[ev.status].label}
              </Badge>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-forest-700/10 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> {ev.participant_count} participants
              </span>
              <Link href={`/events/${ev.id}`}>
                <Button size="sm" variant="secondary">
                  Open Circle <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

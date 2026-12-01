import type { EventRecord, EventStatus } from "@/types/domain";

// ============================================================================
// Event Lifecycle State Machine (BRD Section 11)
// ============================================================================

export const ALLOWED_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  DRAFT: ["REGISTRATION_OPEN", "CANCELLED"],
  REGISTRATION_OPEN: ["REGISTRATION_CLOSED", "CANCELLED"],
  REGISTRATION_CLOSED: ["REGISTRATION_OPEN", "DRAW_COMPLETED", "CANCELLED"],
  DRAW_COMPLETED: ["MYSTERY_PERIOD", "REGISTRATION_CLOSED", "CANCELLED"],
  MYSTERY_PERIOD: ["GIFT_EXCHANGE", "REGISTRATION_CLOSED", "CANCELLED"],
  GIFT_EXCHANGE: ["REVEALED", "CANCELLED"],
  REVEALED: ["COMPLETED"],
  COMPLETED: ["ARCHIVED"],
  ARCHIVED: [],
  CANCELLED: [],
};

export const EVENT_STATUS_LABELS: Record<
  EventStatus,
  { label: string; description: string; tone: "neutral" | "forest" | "gold" | "red" }
> = {
  DRAFT: {
    label: "Draft",
    description: "Setting up circle rules and invitations",
    tone: "neutral",
  },
  REGISTRATION_OPEN: {
    label: "Registration Open",
    description: "Friends can join and discover their gift vibes",
    tone: "forest",
  },
  REGISTRATION_CLOSED: {
    label: "Registration Closed",
    description: "Ready for the Secret Santa draw",
    tone: "gold",
  },
  DRAW_COMPLETED: {
    label: "Draw Completed",
    description: "Secret assignments are sealed and ready",
    tone: "gold",
  },
  MYSTERY_PERIOD: {
    label: "Mystery Period",
    description: "Chat anonymously, exchange clues & prepare gifts",
    tone: "forest",
  },
  GIFT_EXCHANGE: {
    label: "Gift Exchange",
    description: "Gifts are being delivered and exchanged",
    tone: "gold",
  },
  REVEALED: {
    label: "Grand Reveal",
    description: "Unwrap who your Secret Santa was!",
    tone: "red",
  },
  COMPLETED: {
    label: "Completed",
    description: "Relive memories and view Christmas Wrapped",
    tone: "forest",
  },
  ARCHIVED: {
    label: "Archived",
    description: "Preserved in your gifting memories",
    tone: "neutral",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "This circle has been cancelled by the organiser",
    tone: "red",
  },
};

export function canTransitionEventStatus(
  from: EventStatus,
  to: EventStatus
): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidEventTransition(
  from: EventStatus,
  to: EventStatus
): void {
  if (!canTransitionEventStatus(from, to)) {
    throw new Error(
      `Invalid event transition from ${from} to ${to}. Allowed next states: ${
        ALLOWED_TRANSITIONS[from]?.join(", ") || "none"
      }.`
    );
  }
}

export function isRegistrationJoinable(status: EventStatus): boolean {
  return status === "DRAFT" || status === "REGISTRATION_OPEN";
}

export function hasActiveAssignments(status: EventStatus): boolean {
  return (
    status === "DRAW_COMPLETED" ||
    status === "MYSTERY_PERIOD" ||
    status === "GIFT_EXCHANGE" ||
    status === "REVEALED" ||
    status === "COMPLETED" ||
    status === "ARCHIVED"
  );
}

/**
 * Server-authoritative reveal eligibility check (BRD FR-018 & Section 17/18).
 * Never relies on client clock.
 */
export function isRevealAuthorisedNow(
  event: Pick<EventRecord, "status" | "reveal_at" | "configuration">,
  serverNowMs = Date.now()
): { authorised: boolean; reason?: string; secondsUntilReveal: number } {
  if (event.status === "CANCELLED") {
    return {
      authorised: false,
      reason: "This event has been cancelled.",
      secondsUntilReveal: 0,
    };
  }

  if (
    event.status === "REVEALED" ||
    event.status === "COMPLETED" ||
    event.status === "ARCHIVED"
  ) {
    return { authorised: true, secondsUntilReveal: 0 };
  }

  const revealTimeMs = new Date(event.reveal_at).getTime();
  const diffSec = Math.max(0, Math.ceil((revealTimeMs - serverNowMs) / 1000));

  if (!hasActiveAssignments(event.status)) {
    return {
      authorised: false,
      reason: "The Secret Santa draw has not been completed yet.",
      secondsUntilReveal: diffSec,
    };
  }

  // Mode B (Group) or Mode C (Sequential) require organiser to trigger REVEALED state
  const mode = event.configuration?.reveal_mode ?? "INDIVIDUAL";
  if (mode === "INDIVIDUAL" && serverNowMs >= revealTimeMs) {
    return { authorised: true, secondsUntilReveal: 0 };
  }

  return {
    authorised: false,
    reason:
      mode === "INDIVIDUAL"
        ? "Grand Reveal is locked until the scheduled reveal time."
        : "Waiting for the organiser to start the group Grand Reveal.",
    secondsUntilReveal: diffSec,
  };
}


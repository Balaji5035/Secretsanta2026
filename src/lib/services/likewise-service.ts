import {
  appendAuditLog,
  awardPointsIdempotent,
  createNotification,
  getDb,
  isPersistentRemoteStoreConfigured,
  newId,
  persistDb,
  withEventDrawLock,
} from "@/lib/db/store";
import {
  generateAnonymousIdentifier,
  generateInviteToken,
  generateJoinCode,
  hashDevPassword,
  hashToken,
  verifyDevPassword,
} from "@/lib/security/crypto";
import {
  sanitizePlainText,
  validateSafeExternalUrl,
} from "@/lib/security/sanitize";
import {
  assertValidEventTransition,
  hasActiveAssignments,
  isRegistrationJoinable,
  isRevealAuthorisedNow,
} from "@/lib/domain/event-lifecycle";
import {
  generateSecretSantaMatching,
  type MatchingValidationResult,
} from "@/lib/domain/matching";
import {
  buildSecretMissionBrief,
  computeGiftPersonality,
} from "@/lib/domain/personality";
import { generateGiftRecommendations } from "@/lib/domain/recommendations";
import {
  DEFAULT_DAILY_CHALLENGES,
  POINTS_CATALOG,
  SUGGESTED_CONVERSATION_STARTERS,
} from "@/lib/domain/points";
import {
  getActiveEventMember,
  isUserPlatformAdmin,
} from "@/lib/auth/session";
import type {
  Assignment,
  EventConfiguration,
  EventInvitation,
  EventMember,
  EventRecord,
  EventStatus,
  GiftProgressStatus,
  GiftRecommendation,
  Profile,
  SafeMessageDTO,
} from "@/types/domain";

// ============================================================================
// Core Backend Service Layer
// All privileged Secret Santa logic, authorization checks, identity isolation,
// transactional draw handling, and reveal gating execute exclusively here.
// ============================================================================

export class ServiceError extends Error {
  status: number;
  details?: Record<string, unknown>;

  constructor(message: string, status = 400, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function requireMember(eventId: string, profileId: string): EventMember {
  const member = getActiveEventMember(eventId, profileId);
  if (!member) {
    throw new ServiceError("You are not an authorised member of this circle.", 403);
  }
  return member;
}

export function requireOrganiser(eventId: string, profileId: string): EventMember {
  const member = requireMember(eventId, profileId);
  if (member.role !== "ORGANISER") {
    throw new ServiceError("Only the event organiser can perform this action.", 403);
  }
  return member;
}

export function requireAdmin(profileId: string): void {
  if (!isUserPlatformAdmin(profileId)) {
    appendAuditLog({
      actorId: profileId,
      action: "UNAUTHORISED_ADMIN_ACCESS",
      resourceType: "admin_portal",
      resourceId: "admin",
    });
    throw new ServiceError("Administrator access is restricted.", 403);
  }
}

function getPublishedDrawVersion(eventId: string) {
  const db = getDb();
  return (
    db.draw_versions.find(
      (d) => d.event_id === eventId && d.status === "PUBLISHED"
    ) ?? null
  );
}

function getActiveAssignmentForSanta(
  eventId: string,
  santaMemberId: string
): Assignment | null {
  const db = getDb();
  const published = getPublishedDrawVersion(eventId);
  if (!published) return null;
  return (
    db.assignments.find(
      (a) =>
        a.event_id === eventId &&
        a.draw_version_id === published.id &&
        a.santa_member_id === santaMemberId
    ) ?? null
  );
}

function getActiveAssignmentForRecipient(
  eventId: string,
  recipientMemberId: string
): Assignment | null {
  const db = getDb();
  const published = getPublishedDrawVersion(eventId);
  if (!published) return null;
  return (
    db.assignments.find(
      (a) =>
        a.event_id === eventId &&
        a.draw_version_id === published.id &&
        a.recipient_member_id === recipientMemberId
    ) ?? null
  );
}

// ----------------------------------------------------------------------------
// Events & Invitations (FR-003, FR-004, FR-005)
// ----------------------------------------------------------------------------

export function createEventService(
  actor: Profile,
  input: {
    name: string;
    description?: string;
    cover_image_url?: string | null;
    event_type?: EventRecord["event_type"];
    theme?: string;
    currency_code: string;
    minimum_budget: number;
    maximum_budget: number;
    registration_deadline: string;
    draw_at: string;
    gift_exchange_at: string;
    reveal_at: string;
    timezone: string;
    visibility: "PRIVATE" | "INVITE_ONLY";
    delivery_method: EventRecord["delivery_method"];
    configuration?: Partial<EventConfiguration>;
    auto_enroll_unassigned?: boolean;
  }
) {
  const db = getDb();
  const now = new Date().toISOString();
  const eventId = newId("evt");

  const config: EventConfiguration = {
    anonymous_messaging: true,
    gift_discovery: true,
    wishlist: true,
    clues: true,
    guess_your_santa: true,
    daily_challenges: true,
    leaderboard: true,
    event_memories: true,
    group_reveal: true,
    reveal_mode: "INDIVIDUAL",
    prevent_reciprocal: true,
    min_participants: 3,
    organisation_name: "Tolaram",
    additional_instructions: "",
    clue_count: 3,
    clue_release_mode: "MANUAL",
    exclude_organiser_from_draw: true,
    admin_can_view_matches: true,
    ...input.configuration,
  };

  const event: EventRecord = {
    id: eventId,
    owner_id: actor.id,
    name: sanitizePlainText(input.name, 120),
    description: input.description ? sanitizePlainText(input.description, 1000) : null,
    cover_image_url: input.cover_image_url ?? null,
    event_type: input.event_type ?? "SECRET_SANTA",
    theme: input.theme ?? "secretly-yours",
    currency_code: input.currency_code.toUpperCase(),
    minimum_budget: input.minimum_budget,
    maximum_budget: input.maximum_budget,
    registration_deadline: input.registration_deadline,
    draw_at: input.draw_at,
    gift_exchange_at: input.gift_exchange_at,
    reveal_at: input.reveal_at,
    timezone: input.timezone || actor.timezone || "UTC",
    status: "REGISTRATION_OPEN",
    visibility: input.visibility,
    delivery_method: input.delivery_method,
    configuration: config,
    created_at: now,
    updated_at: now,
  };

  const ownerHasDiscovery = db.user_preferences.some((p) => p.user_id === actor.id);
  const ownerMember: EventMember = {
    id: newId("mem"),
    event_id: eventId,
    user_id: actor.id,
    role: "ORGANISER",
    membership_status: "CONFIRMED",
    joined_at: now,
    confirmed_at: now,
    discovery_completed: ownerHasDiscovery,
    created_at: now,
    updated_at: now,
  };

  const rawToken = generateInviteToken();
  const rawJoinCode = generateJoinCode();
  const invitation: EventInvitation = {
    id: newId("inv"),
    event_id: eventId,
    token_hash: hashToken(rawToken),
    join_code_hash: hashToken(rawJoinCode),
    created_by: actor.id,
    expires_at: input.registration_deadline,
    revoked_at: null,
    maximum_uses: 500,
    usage_count: 0,
    created_at: now,
  };

  db.events.unshift(event);
  db.event_members.push(ownerMember);
  db.event_invitations.push(invitation);

  // Auto-enroll late joinees who are not yet in any active circle
  let autoEnrolledCount = 0;
  if (input.auto_enroll_unassigned) {
    const activeNonAdminUserIdsInCircles = new Set(
      db.event_members
        .filter(
          (m) =>
            m.role === "PARTICIPANT" &&
            (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
        )
        .map((m) => m.user_id)
    );
    const adminIds = new Set(
      db.platform_roles
        .filter((r) => r.role === "PLATFORM_ADMIN" && r.revoked_at === null)
        .map((r) => r.user_id)
    );

    for (const p of db.profiles) {
      if (p.id === actor.id || p.is_suspended || adminIds.has(p.id)) continue;
      if (activeNonAdminUserIdsInCircles.has(p.id)) continue;
      const hasPref = db.user_preferences.some((up) => up.user_id === p.id);
      db.event_members.push({
        id: newId("mem"),
        event_id: eventId,
        user_id: p.id,
        role: "PARTICIPANT",
        membership_status: "CONFIRMED",
        joined_at: now,
        confirmed_at: now,
        discovery_completed: hasPref,
        created_at: now,
        updated_at: now,
      });
      createNotification({
        userId: p.id,
        eventId,
        type: "EVENT_INVITATION",
        title: `You've been added to ${event.name} 🎅`,
        body: "Swipe your gift vibe cards and wishlist so you're ready for this circle's Secret Draw!",
        deepLink: "/discover",
      });
      autoEnrolledCount++;
    }
  }

  // Seed default daily challenges if enabled
  if (config.daily_challenges) {
    const startBase = new Date(input.draw_at).getTime();
    DEFAULT_DAILY_CHALLENGES.forEach((c, idx) => {
      db.challenges.push({
        id: newId("chal"),
        event_id: eventId,
        title: c.title,
        description: c.description,
        challenge_type: c.challenge_type,
        starts_at: new Date(startBase + idx * 86400 * 1000).toISOString(),
        ends_at: input.gift_exchange_at,
        points: c.points,
        status: idx === 0 ? "ACTIVE" : "SCHEDULED",
      });
    });
  }

  persistDb(db);
  appendAuditLog({
    actorId: actor.id,
    eventId,
    action: "EVENT_CREATED",
    resourceType: "events",
    resourceId: eventId,
    metadata: { event_type: event.event_type, currency_code: event.currency_code },
  });

  return {
    event,
    membership: ownerMember,
    auto_enrolled_count: autoEnrolledCount,
    invitation: {
      id: invitation.id,
      token: rawToken,
      join_code: rawJoinCode,
      expires_at: invitation.expires_at,
    },
  };
}

export function createInvitationService(
  eventId: string,
  actorId: string,
  options?: { expires_at?: string; maximum_uses?: number | null; revoke_existing?: boolean }
) {
  requireOrganiser(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);
  if (!isRegistrationJoinable(event.status)) {
    throw new ServiceError("Cannot create invitations when registration is closed.", 400);
  }

  const now = new Date().toISOString();
  if (options?.revoke_existing) {
    for (const inv of db.event_invitations) {
      if (inv.event_id === eventId && !inv.revoked_at) {
        inv.revoked_at = now;
      }
    }
  }

  const rawToken = generateInviteToken();
  const rawJoinCode = generateJoinCode();
  const regDeadlineMs = new Date(event.registration_deadline).getTime();
  const defaultExpiry =
    Number.isFinite(regDeadlineMs) && regDeadlineMs > Date.now()
      ? event.registration_deadline
      : new Date(Date.now() + 14 * 86400 * 1000).toISOString();

  const invitation: EventInvitation = {
    id: newId("inv"),
    event_id: eventId,
    token_hash: hashToken(rawToken),
    join_code_hash: hashToken(rawJoinCode),
    created_by: actorId,
    expires_at: options?.expires_at ?? defaultExpiry,
    revoked_at: null,
    maximum_uses: options?.maximum_uses ?? 500,
    usage_count: 0,
    created_at: now,
  };

  db.event_invitations.push(invitation);
  persistDb(db);

  appendAuditLog({
    actorId,
    eventId,
    action: "INVITATION_CREATED",
    resourceType: "event_invitations",
    resourceId: invitation.id,
  });

  return {
    id: invitation.id,
    token: rawToken,
    join_code: rawJoinCode,
    expires_at: invitation.expires_at,
    maximum_uses: invitation.maximum_uses,
    usage_count: invitation.usage_count,
  };
}

export function revokeInvitationService(
  invitationId: string,
  actorId: string
): void {
  const db = getDb();
  const inv = db.event_invitations.find((i) => i.id === invitationId);
  if (!inv) throw new ServiceError("Invitation not found.", 404);
  requireOrganiser(inv.event_id, actorId);
  inv.revoked_at = new Date().toISOString();
  persistDb(db);
  appendAuditLog({
    actorId,
    eventId: inv.event_id,
    action: "INVITATION_REVOKED",
    resourceType: "event_invitations",
    resourceId: inv.id,
  });
}

function findInvitationByTokenOrCode(rawInput: string): EventInvitation | null {
  const db = getDb();
  const trimmed = rawInput.trim();
  const tokenHash = hashToken(trimmed);
  const codeHash = hashToken(trimmed.toUpperCase());
  return (
    db.event_invitations.find(
      (i) => i.token_hash === tokenHash || i.join_code_hash === codeHash
    ) ?? null
  );
}

/**
 * Public invitation preview (FR-004):
 * Exposes ONLY limited event info — NEVER participant lists or private data.
 */
export function previewInvitationService(tokenOrCode: string) {
  const inv = findInvitationByTokenOrCode(tokenOrCode);
  if (!inv) {
    throw new ServiceError("This invitation link or code is invalid.", 404, {
      code: "INVALID_INVITATION",
    });
  }
  if (inv.revoked_at) {
    throw new ServiceError("This invitation has been revoked by the organiser.", 410, {
      code: "INVITATION_REVOKED",
    });
  }
  if (new Date(inv.expires_at).getTime() < Date.now()) {
    throw new ServiceError(
      "This invitation has expired. Please ask the organiser for a new link.",
      410,
      { code: "INVITATION_EXPIRED" }
    );
  }
  if (inv.maximum_uses !== null && inv.usage_count >= inv.maximum_uses) {
    throw new ServiceError("This invitation has reached its maximum number of uses.", 410, {
      code: "INVITATION_EXHAUSTED",
    });
  }

  const db = getDb();
  const event = db.events.find((e) => e.id === inv.event_id);
  if (!event) throw new ServiceError("Event not found.", 404);
  if (event.status === "CANCELLED") {
    throw new ServiceError("This circle has been cancelled.", 410, {
      code: "EVENT_CANCELLED",
    });
  }

  const organiser = db.profiles.find((p) => p.id === event.owner_id);
  return {
    event_id: event.id,
    name: event.name,
    description: event.description,
    theme: event.theme,
    currency_code: event.currency_code,
    minimum_budget: event.minimum_budget,
    maximum_budget: event.maximum_budget,
    gift_exchange_at: event.gift_exchange_at,
    registration_deadline: event.registration_deadline,
    delivery_method: event.delivery_method,
    status: event.status,
    joinable: isRegistrationJoinable(event.status),
    organiser_name: organiser?.display_name ?? "Circle Organiser",
    additional_instructions: event.configuration.additional_instructions ?? "",
  };
}

export function acceptInvitationService(tokenOrCode: string, actor: Profile) {
  const inv = findInvitationByTokenOrCode(tokenOrCode);
  if (!inv) throw new ServiceError("Invalid invitation token or code.", 404);
  if (inv.revoked_at) throw new ServiceError("This invitation has been revoked.", 410);
  if (new Date(inv.expires_at).getTime() < Date.now()) {
    throw new ServiceError("This invitation has expired. Please contact the organiser.", 410);
  }
  if (inv.maximum_uses !== null && inv.usage_count >= inv.maximum_uses) {
    throw new ServiceError("This invitation has reached its usage limit.", 410);
  }

  const db = getDb();
  const event = db.events.find((e) => e.id === inv.event_id);
  if (!event) throw new ServiceError("Event not found.", 404);

  // Prevent duplicate registration: redirect smoothly to existing active membership
  const existing = db.event_members.find(
    (m) => m.event_id === event.id && m.user_id === actor.id
  );
  if (existing && (existing.membership_status === "CONFIRMED" || existing.membership_status === "JOINED")) {
    return { event_id: event.id, membership: existing, already_member: true };
  }

  if (!isRegistrationJoinable(event.status)) {
    throw new ServiceError(
      "Registration for this circle is closed and cannot accept new participants.",
      400,
      { code: "REGISTRATION_CLOSED" }
    );
  }

  const now = new Date().toISOString();
  const hasDiscovery = db.user_preferences.some((p) => p.user_id === actor.id);

  let membership: EventMember;
  if (existing) {
    existing.membership_status = "CONFIRMED";
    existing.confirmed_at = now;
    existing.discovery_completed = hasDiscovery;
    existing.updated_at = now;
    membership = existing;
  } else {
    membership = {
      id: newId("mem"),
      event_id: event.id,
      user_id: actor.id,
      role: "PARTICIPANT",
      membership_status: "CONFIRMED",
      joined_at: now,
      confirmed_at: now,
      discovery_completed: hasDiscovery,
      created_at: now,
      updated_at: now,
    };
    db.event_members.push(membership);
  }

  inv.usage_count += 1;
  persistDb(db);

  if (actor.onboarding_completed) {
    awardPointsIdempotent({
      eventId: event.id,
      participantMemberId: membership.id,
      activityType: "COMPLETE_PROFILE",
      referenceId: "profile",
      points: POINTS_CATALOG.COMPLETE_PROFILE.points,
    });
  }

  if (hasDiscovery) {
    awardPointsIdempotent({
      eventId: event.id,
      participantMemberId: membership.id,
      activityType: "COMPLETE_DISCOVERY",
      referenceId: "discovery",
      points: POINTS_CATALOG.COMPLETE_DISCOVERY.points,
    });
  }

  createNotification({
    userId: event.owner_id,
    eventId: event.id,
    type: "PARTICIPANT_JOINED",
    title: `${actor.display_name} joined ${event.name}`,
    body: "Check your organiser dashboard to monitor circle readiness.",
    deepLink: `/events/${event.id}/organiser`,
  });

  appendAuditLog({
    actorId: actor.id,
    eventId: event.id,
    action: "PARTICIPANT_JOINED",
    resourceType: "event_members",
    resourceId: membership.id,
  });

  return { event_id: event.id, membership, already_member: false };
}

// ----------------------------------------------------------------------------
// Lifecycle Transitions & Participant Management (FR-005, Section 11)
// ----------------------------------------------------------------------------

export function transitionEventStatusService(
  eventId: string,
  actorId: string,
  nextStatus: EventStatus
): EventRecord {
  requireOrganiser(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  try {
    assertValidEventTransition(event.status, nextStatus);
  } catch (err) {
    throw new ServiceError((err as Error).message, 400);
  }

  const previous = event.status;
  event.status = nextStatus;
  event.updated_at = new Date().toISOString();
  persistDb(db);

  appendAuditLog({
    actorId,
    eventId,
    action: "EVENT_STATUS_CHANGED",
    resourceType: "events",
    resourceId: eventId,
    metadata: { from: previous, to: nextStatus },
  });

  // Notify participants on cancellation or reveal
  if (nextStatus === "CANCELLED" || nextStatus === "REVEALED") {
    const members = db.event_members.filter(
      (m) =>
        m.event_id === eventId &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
    );
    for (const m of members) {
      createNotification({
        userId: m.user_id,
        eventId,
        type: nextStatus === "CANCELLED" ? "EVENT_CANCELLED" : "REVEAL_STARTING",
        title:
          nextStatus === "CANCELLED"
            ? `${event.name} was cancelled`
            : `Grand Reveal is live for ${event.name}!`,
        body:
          nextStatus === "CANCELLED"
            ? "The organiser has cancelled this circle. All actions have been disabled."
            : "Tap to unwrap your digital gift box and discover who your Secret Santa was!",
        deepLink:
          nextStatus === "CANCELLED" ? "/home" : `/events/${eventId}/reveal`,
      });
    }
  }

  return event;
}

export function removeParticipantService(
  eventId: string,
  memberId: string,
  actorId: string
): void {
  requireOrganiser(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const member = db.event_members.find(
    (m) => m.id === memberId && m.event_id === eventId
  );
  if (!member) throw new ServiceError("Participant not found.", 404);
  if (member.user_id === event.owner_id) {
    throw new ServiceError("The event owner cannot be removed.", 400);
  }

  if (hasActiveAssignments(event.status)) {
    throw new ServiceError(
      "Assignments are already published. Perform a controlled draw reset before removing participants so no one is left unmatched.",
      409,
      { code: "CONTROLLED_RESET_REQUIRED" }
    );
  }

  member.membership_status = "REMOVED";
  member.updated_at = new Date().toISOString();
  // Remove associated exclusions
  db.matching_exclusions = db.matching_exclusions.filter(
    (ex) =>
      ex.event_id !== eventId ||
      (ex.giver_member_id !== memberId && ex.excluded_recipient_member_id !== memberId)
  );
  persistDb(db);

  appendAuditLog({
    actorId,
    eventId,
    action: "PARTICIPANT_REMOVED",
    resourceType: "event_members",
    resourceId: memberId,
  });
}

// ----------------------------------------------------------------------------
// Secure Secret Santa Draw Engine (FR-006)
// ----------------------------------------------------------------------------

export function validateDrawService(
  eventId: string,
  actorId: string
): Omit<MatchingValidationResult, "sampleAssignments"> & { eligible_count: number } {
  requireOrganiser(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const excludeOrganiser = Boolean(event.configuration.exclude_organiser_from_draw);
  const eligibleMembers = db.event_members.filter(
    (m) =>
      m.event_id === eventId &&
      (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED") &&
      (!excludeOrganiser || m.role !== "ORGANISER")
  );
  const exclusions = db.matching_exclusions
    .filter((ex) => ex.event_id === eventId)
    .map((ex) => ({
      giverId: ex.giver_member_id,
      excludedRecipientId: ex.excluded_recipient_member_id,
    }));

  const res = generateSecretSantaMatching(
    eligibleMembers.map((m) => m.id),
    exclusions,
    {
      preventReciprocal: event.configuration.prevent_reciprocal,
      minParticipants: event.configuration.min_participants ?? 3,
    }
  );

  // Never leak sample assignments in validation response!
  return {
    feasible: res.feasible,
    reason: res.reason,
    problematicMemberIds: res.problematicMemberIds,
    eligible_count: eligibleMembers.length,
  };
}

export async function executeAndPublishDrawService(
  eventId: string,
  actorId: string,
  publishImmediately = true
) {
  requireOrganiser(eventId, actorId);

  return withEventDrawLock(eventId, () => {
    const db = getDb();
    const event = db.events.find((e) => e.id === eventId);
    if (!event) throw new ServiceError("Event not found.", 404);

    if (event.status === "CANCELLED" || event.status === "ARCHIVED") {
      throw new ServiceError("Cannot run draw on a cancelled or archived event.", 400);
    }

    const existingPublished = getPublishedDrawVersion(eventId);
    if (existingPublished) {
      throw new ServiceError(
        "A published draw already exists for this event. Use the controlled reset workflow to redraw.",
        409,
        { code: "DRAW_ALREADY_PUBLISHED" }
      );
    }

    const excludeOrganiser = Boolean(event.configuration.exclude_organiser_from_draw);
    const eligibleMembers = db.event_members.filter(
      (m) =>
        m.event_id === eventId &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED") &&
        (!excludeOrganiser || m.role !== "ORGANISER")
    );

    const exclusions = db.matching_exclusions
      .filter((ex) => ex.event_id === eventId)
      .map((ex) => ({
        giverId: ex.giver_member_id,
        excludedRecipientId: ex.excluded_recipient_member_id,
      }));

    const result = generateSecretSantaMatching(
      eligibleMembers.map((m) => m.id),
      exclusions,
      {
        preventReciprocal: event.configuration.prevent_reciprocal,
        minParticipants: event.configuration.min_participants ?? 3,
      }
    );

    if (!result.feasible || !result.sampleAssignments) {
      throw new ServiceError(
        result.reason ?? "Matching constraints are incompatible.",
        422,
        { problematicMemberIds: result.problematicMemberIds }
      );
    }

    const now = new Date().toISOString();

    // Invalidate any prior DRAFT draw versions
    for (const dv of db.draw_versions) {
      if (dv.event_id === eventId && dv.status === "DRAFT") {
        dv.status = "INVALIDATED";
        dv.invalidated_at = now;
      }
    }

    const nextVersionNumber =
      db.draw_versions
        .filter((d) => d.event_id === eventId)
        .reduce((max, d) => Math.max(max, d.version_number), 0) + 1;

    const drawVersionId = newId("draw");
    db.draw_versions.push({
      id: drawVersionId,
      event_id: eventId,
      version_number: nextVersionNumber,
      status: publishImmediately ? "PUBLISHED" : "DRAFT",
      created_by: actorId,
      created_at: now,
      published_at: publishImmediately ? now : null,
      invalidated_at: null,
    });

    for (const pair of result.sampleAssignments) {
      const assignmentId = newId("asgn");
      db.assignments.push({
        id: assignmentId,
        event_id: eventId,
        draw_version_id: drawVersionId,
        santa_member_id: pair.santaMemberId,
        recipient_member_id: pair.recipientMemberId,
        first_viewed_at: null,
        created_at: now,
      });

      const conversationId = newId("conv");
      db.conversations.push({
        id: conversationId,
        event_id: eventId,
        assignment_id: assignmentId,
        status: "ACTIVE",
        created_at: now,
      });

      db.conversation_members.push(
        {
          id: newId("cm"),
          conversation_id: conversationId,
          event_member_id: pair.santaMemberId,
          anonymous_identifier: generateAnonymousIdentifier("SANTA"),
          conversation_role: "SANTA",
        },
        {
          id: newId("cm"),
          conversation_id: conversationId,
          event_member_id: pair.recipientMemberId,
          anonymous_identifier: generateAnonymousIdentifier("RECIPIENT"),
          conversation_role: "RECIPIENT",
        }
      );

      db.gift_progress.push({
        id: newId("gp"),
        assignment_id: assignmentId,
        status: "NOT_STARTED",
        updated_at: now,
      });
    }

    if (publishImmediately) {
      event.status = "MYSTERY_PERIOD";
      event.updated_at = now;
      for (const m of eligibleMembers) {
        createNotification({
          userId: m.user_id,
          eventId,
          type: "DRAW_COMPLETED",
          title: "Your Secret Mission is waiting!",
          body: `The Secret Santa draw for ${event.name} is complete. Open your sealed envelope!`,
          deepLink: `/events/${eventId}/mission`,
        });
      }
    } else if (event.status === "REGISTRATION_OPEN") {
      event.status = "REGISTRATION_CLOSED";
      event.updated_at = now;
    }

    persistDb(db);

    appendAuditLog({
      actorId,
      eventId,
      action: publishImmediately ? "DRAW_PUBLISHED" : "DRAW_DRAFT_CREATED",
      resourceType: "draw_versions",
      resourceId: drawVersionId,
      metadata: {
        version_number: nextVersionNumber,
        participant_count: eligibleMembers.length,
      },
    });

    // Return ONLY metadata — NEVER return assignments to the organiser!
    return {
      draw_version_id: drawVersionId,
      version_number: nextVersionNumber,
      status: publishImmediately ? "PUBLISHED" : "DRAFT",
      participant_count: eligibleMembers.length,
      event_status: event.status,
    };
  });
}

export async function resetDrawService(
  eventId: string,
  actorId: string,
  confirmNotifyParticipants: boolean
) {
  requireOrganiser(eventId, actorId);

  return withEventDrawLock(eventId, () => {
    const db = getDb();
    const event = db.events.find((e) => e.id === eventId);
    if (!event) throw new ServiceError("Event not found.", 404);

    if (event.status === "REVEALED" || event.status === "COMPLETED" || event.status === "ARCHIVED") {
      throw new ServiceError("Cannot reset a draw after the event has been revealed.", 400);
    }

    const activeVersion = getPublishedDrawVersion(eventId);
    if (!activeVersion) {
      throw new ServiceError("There is no active published draw to reset.", 400);
    }

    const activeAssignments = db.assignments.filter(
      (a) => a.draw_version_id === activeVersion.id
    );
    const anyViewed = activeAssignments.some((a) => a.first_viewed_at !== null);

    if (anyViewed && !confirmNotifyParticipants) {
      throw new ServiceError(
        "Assignments have already been viewed by participants. Explicit confirmation is required to invalidate them and notify everyone.",
        409,
        { code: "CONFIRMATION_REQUIRED", any_viewed: true }
      );
    }

    const now = new Date().toISOString();
    activeVersion.status = "INVALIDATED";
    activeVersion.invalidated_at = now;

    // Invalidate obsolete conversations so stale anonymous chats cannot continue
    const invalidatedAssignmentIds = new Set(activeAssignments.map((a) => a.id));
    for (const conv of db.conversations) {
      if (invalidatedAssignmentIds.has(conv.assignment_id)) {
        conv.status = "INVALIDATED";
      }
    }

    event.status = "REGISTRATION_CLOSED";
    event.updated_at = now;
    persistDb(db);

    const members = db.event_members.filter(
      (m) =>
        m.event_id === eventId &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
    );
    for (const m of members) {
      createNotification({
        userId: m.user_id,
        eventId,
        type: "DRAW_RESET",
        title: `Draw reset for ${event.name}`,
        body: "The organiser has reset the Secret Santa draw. You will be notified as soon as new assignments are sealed.",
        deepLink: `/events/${eventId}`,
      });
    }

    appendAuditLog({
      actorId,
      eventId,
      action: "DRAW_RESET",
      resourceType: "draw_versions",
      resourceId: activeVersion.id,
      metadata: {
        version_number: activeVersion.version_number,
        any_viewed: anyViewed,
      },
    });

    return { reset: true, invalidated_version: activeVersion.version_number };
  });
}

// ----------------------------------------------------------------------------
// Recipient Gift Intelligence ("Your Secret Mission" — FR-009 & FR-010)
// Narrowly scoped strictly to the authenticated Santa's own assigned recipient!
// ----------------------------------------------------------------------------

export function getMyRecipientService(eventId: string, actorId: string) {
  const member = requireMember(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const assignment = getActiveAssignmentForSanta(eventId, member.id);
  if (!assignment) {
    return { assigned: false, event_status: event.status };
  }

  const firstTimeOpening = assignment.first_viewed_at === null;
  if (firstTimeOpening) {
    assignment.first_viewed_at = new Date().toISOString();
    persistDb(db);
  }

  const recipientMember = db.event_members.find(
    (m) => m.id === assignment.recipient_member_id
  );
  const recipientProfile = recipientMember
    ? db.profiles.find((p) => p.id === recipientMember.user_id)
    : null;

  if (!recipientMember || !recipientProfile) {
    throw new ServiceError("Assigned recipient record unavailable.", 500);
  }

  // Filter preferences, wishlist, and constraints STRICTLY by visibility permissions!
  const allowedPreferences = db.user_preferences.filter(
    (p) =>
      p.user_id === recipientProfile.id &&
      p.visibility !== "ONLY_ME"
  );

  const positivePreferences = allowedPreferences.filter(
    (p) => p.preference_strength === "LOVE" || p.preference_strength === "LIKE"
  );

  const cardById = new Map(db.discovery_cards.map((c) => [c.id, c]));
  const catById = new Map(db.gift_categories.map((c) => [c.id, c]));

  const topInterestMap = new Map<string, number>();
  for (const pref of positivePreferences) {
    const card = cardById.get(pref.discovery_card_id);
    if (!card) continue;
    const cat = catById.get(card.category_id);
    if (!cat) continue;
    const w = pref.preference_strength === "LOVE" ? 3 : 1;
    topInterestMap.set(cat.name, (topInterestMap.get(cat.name) ?? 0) + w);
  }
  const topInterests = Array.from(topInterestMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  const showWishlist = recipientProfile.privacy_settings.show_wishlist_to_santa !== false;
  const sharedWishlist = showWishlist
    ? db.wishlist_items
      .filter(
        (w) =>
          w.user_id === recipientProfile.id &&
          (w.visibility === "ASSIGNED_SANTA" ||
            w.visibility === "EVENT_PARTICIPANTS")
      )
      .sort((a, b) => a.priority - b.priority)
    : [];

  const sharedConstraints = db.gift_constraints.filter(
    (c) =>
      c.user_id === recipientProfile.id &&
      (c.visibility === "ASSIGNED_SANTA" || c.visibility === "EVENT_PARTICIPANTS")
  );

  const personality =
    db.gift_personalities
      .filter((gp) => gp.user_id === recipientProfile.id)
      .sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] ?? null;

  const progress = db.gift_progress.find(
    (gp) => gp.assignment_id === assignment.id
  ) ?? {
    id: "",
    assignment_id: assignment.id,
    status: "NOT_STARTED" as GiftProgressStatus,
    updated_at: assignment.created_at,
  };

  const conversation = db.conversations.find(
    (c) => c.assignment_id === assignment.id && c.status === "ACTIVE"
  );

  const sentClues = db.clues
    .filter((c) => c.assignment_id === assignment.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const recommendations: GiftRecommendation[] = generateGiftRecommendations({
    preferences: allowedPreferences,
    cards: db.discovery_cards,
    categories: db.gift_categories,
    wishlist: sharedWishlist,
    constraints: sharedConstraints,
    personalityType: personality?.personality_type,
    minBudget: event.minimum_budget,
    maxBudget: event.maximum_budget,
    currencyCode: event.currency_code,
  });

  const missionBrief = buildSecretMissionBrief({
    recipientName: recipientProfile.display_name,
    topInterests,
    personalityType: personality?.personality_type,
    avoidItems: sharedConstraints,
    minBudget: event.minimum_budget,
    maxBudget: event.maximum_budget,
    currencyCode: event.currency_code,
  });

  return {
    assigned: true,
    first_time_opening: firstTimeOpening,
    conversation_id: conversation?.id ?? null,
    budget: {
      currency_code: event.currency_code,
      minimum_budget: event.minimum_budget,
      maximum_budget: event.maximum_budget,
    },
    recipient: {
      display_name: recipientProfile.display_name,
      nickname: recipientProfile.nickname,
      avatar_url: recipientProfile.privacy_settings.show_avatar_to_circle
        ? recipientProfile.avatar_url
        : null,
      bio: recipientProfile.bio,
      personality: personality
        ? {
          personality_type: personality.personality_type,
          preference_summary: personality.preference_summary,
        }
        : null,
      top_interests: topInterests,
      wishlist: sharedWishlist,
      constraints: sharedConstraints,
    },
    mission_brief: missionBrief,
    recommendations,
    gift_progress: progress.status,
    sent_clues: sentClues.map((c) => ({
      id: c.id,
      clue_text: c.clue_text,
      release_at: c.release_at,
      released_at: c.released_at,
    })),
  };
}

// ----------------------------------------------------------------------------
// Anonymous Messaging Gateway (FR-011)
// CRITICAL SECURITY INVARIANT:
// - Never return sender_member_id, user_id, email, or Santa's real name.
// - Verify caller belongs to the conversation AND conversation is ACTIVE.
// ----------------------------------------------------------------------------

export function listMyConversationsService(eventId: string, actorId: string) {
  const member = requireMember(eventId, actorId);
  const db = getDb();
  const published = getPublishedDrawVersion(eventId);
  if (!published) {
    return { my_recipient: null, my_santa: null, starters: SUGGESTED_CONVERSATION_STARTERS };
  }

  const activeConvs = db.conversations.filter(
    (c) => c.event_id === eventId && c.status === "ACTIVE"
  );

  const buildSummary = (role: "SANTA" | "RECIPIENT") => {
    const cm = db.conversation_members.find(
      (m) =>
        m.event_member_id === member.id &&
        m.conversation_role === role &&
        activeConvs.some((c) => c.id === m.conversation_id)
    );
    if (!cm) return null;

    const conv = activeConvs.find((c) => c.id === cm.conversation_id)!;
    const otherCm = db.conversation_members.find(
      (m) => m.conversation_id === conv.id && m.event_member_id !== member.id
    );

    // If caller IS the Santa (conversation_role === 'SANTA'), they already know their recipient's name.
    // If caller IS the Recipient (conversation_role === 'RECIPIENT'), counterpart MUST stay anonymous!
    let counterpartLabel = otherCm?.anonymous_identifier ?? "Secret Santa";
    if (role === "SANTA" && otherCm) {
      const recMember = db.event_members.find((em) => em.id === otherCm.event_member_id);
      const recProfile = recMember
        ? db.profiles.find((p) => p.id === recMember.user_id)
        : null;
      if (recProfile) counterpartLabel = recProfile.display_name;
    }

    const convMessages = db.messages.filter(
      (msg) =>
        msg.conversation_id === conv.id &&
        !msg.deleted_at &&
        msg.moderation_status !== "HIDDEN"
    );

    const unreadCount = convMessages.filter(
      (msg) =>
        msg.sender_member_id !== member.id &&
        !db.message_read_receipts.some(
          (rr) => rr.message_id === msg.id && rr.event_member_id === member.id
        )
    ).length;

    const lastMsg = convMessages[convMessages.length - 1] ?? null;

    return {
      conversation_id: conv.id,
      tab: role === "SANTA" ? "recipient" : "santa",
      my_alias: cm.anonymous_identifier,
      counterpart_label: counterpartLabel,
      unread_count: unreadCount,
      last_message_preview: lastMsg ? lastMsg.body.slice(0, 80) : null,
      last_message_at: lastMsg ? lastMsg.created_at : conv.created_at,
    };
  };

  return {
    my_recipient: buildSummary("SANTA"),
    my_santa: buildSummary("RECIPIENT"),
    starters: SUGGESTED_CONVERSATION_STARTERS,
  };
}

export function getConversationMessagesService(
  conversationId: string,
  actorId: string
): {
  conversation_id: string;
  my_role: "SANTA" | "RECIPIENT";
  counterpart_label: string;
  messages: SafeMessageDTO[];
} {
  const db = getDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new ServiceError("Conversation not found.", 404);
  if (conv.status !== "ACTIVE") {
    throw new ServiceError("This conversation is no longer active.", 410);
  }

  const member = requireMember(conv.event_id, actorId);
  const myCm = db.conversation_members.find(
    (cm) => cm.conversation_id === conv.id && cm.event_member_id === member.id
  );
  if (!myCm) {
    appendAuditLog({
      actorId,
      eventId: conv.event_id,
      action: "UNAUTHORISED_CONVERSATION_ACCESS",
      resourceType: "conversations",
      resourceId: conv.id,
    });
    throw new ServiceError("You are not authorised to view this conversation.", 403);
  }

  const membersByMemberId = new Map(
    db.conversation_members
      .filter((cm) => cm.conversation_id === conv.id)
      .map((cm) => [cm.event_member_id, cm])
  );

  const otherCm = Array.from(membersByMemberId.values()).find(
    (cm) => cm.event_member_id !== member.id
  );

  let counterpartLabel = otherCm?.anonymous_identifier ?? "Secret Santa";
  if (myCm.conversation_role === "SANTA" && otherCm) {
    const recMember = db.event_members.find((m) => m.id === otherCm.event_member_id);
    const recProfile = recMember
      ? db.profiles.find((p) => p.id === recMember.user_id)
      : null;
    if (recProfile) counterpartLabel = recProfile.display_name;
  }

  const safeMessages: SafeMessageDTO[] = db.messages
    .filter(
      (msg) =>
        msg.conversation_id === conv.id &&
        !msg.deleted_at &&
        msg.moderation_status !== "HIDDEN"
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((msg) => {
      const isSelf = msg.sender_member_id === member.id;
      const senderCm = membersByMemberId.get(msg.sender_member_id);
      return {
        id: msg.id,
        conversation_id: msg.conversation_id,
        sender_alias: isSelf
          ? "You"
          : myCm.conversation_role === "SANTA"
            ? counterpartLabel
            : senderCm?.anonymous_identifier ?? "Your Secret Santa",
        is_self: isSelf,
        body: msg.body,
        message_type: msg.message_type,
        created_at: msg.created_at,
      };
    });

  return {
    conversation_id: conv.id,
    my_role: myCm.conversation_role,
    counterpart_label: counterpartLabel,
    messages: safeMessages,
  };
}

export function sendAnonymousMessageService(
  conversationId: string,
  actorId: string,
  rawBody: string
): SafeMessageDTO {
  const db = getDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new ServiceError("Conversation not found.", 404);
  if (conv.status !== "ACTIVE") {
    throw new ServiceError("Cannot send messages in an inactive conversation.", 410);
  }

  const event = db.events.find((e) => e.id === conv.event_id);
  if (!event || event.status === "CANCELLED") {
    throw new ServiceError("Event is not active.", 400);
  }
  if (!event.configuration.anonymous_messaging) {
    throw new ServiceError("Anonymous messaging is disabled for this circle.", 403);
  }

  const member = requireMember(conv.event_id, actorId);
  const myCm = db.conversation_members.find(
    (cm) => cm.conversation_id === conv.id && cm.event_member_id === member.id
  );
  if (!myCm) {
    throw new ServiceError("You are not a participant in this conversation.", 403);
  }

  const body = sanitizePlainText(rawBody, 1500);
  if (!body) throw new ServiceError("Message cannot be empty.", 400);

  const now = new Date().toISOString();
  const messageId = newId("msg");
  db.messages.push({
    id: messageId,
    conversation_id: conv.id,
    sender_member_id: member.id,
    body,
    message_type: "TEXT",
    created_at: now,
    edited_at: null,
    deleted_at: null,
    moderation_status: "VISIBLE",
  });
  persistDb(db);

  // Award points idempotently for first meaningful message
  if (body.length >= 6) {
    awardPointsIdempotent({
      eventId: conv.event_id,
      participantMemberId: member.id,
      activityType: "FIRST_MEANINGFUL_MESSAGE",
      referenceId: "first-message",
      points: POINTS_CATALOG.FIRST_MEANINGFUL_MESSAGE.points,
    });
  }

  // Notify counterpart WITHOUT exposing identity or message secrets
  const otherCm = db.conversation_members.find(
    (cm) => cm.conversation_id === conv.id && cm.event_member_id !== member.id
  );
  if (otherCm) {
    const otherMember = db.event_members.find((m) => m.id === otherCm.event_member_id);
    if (otherMember) {
      const counterpartTab =
        otherCm.conversation_role === "RECIPIENT" ? "santa" : "recipient";
      createNotification({
        userId: otherMember.user_id,
        eventId: conv.event_id,
        type: "ANONYMOUS_MESSAGE",
        title:
          otherCm.conversation_role === "RECIPIENT"
            ? "New message from your Secret Santa"
            : "New anonymous reply from your Recipient",
        body: "Tap to read and reply securely inside Likewise.",
        deepLink: `/events/${conv.event_id}/chat?tab=${counterpartTab}`,
      });
    }
  }

  return {
    id: messageId,
    conversation_id: conv.id,
    sender_alias: "You",
    is_self: true,
    body,
    message_type: "TEXT",
    created_at: now,
  };
}

export function markConversationReadService(
  conversationId: string,
  actorId: string
): void {
  const db = getDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new ServiceError("Conversation not found.", 404);
  const member = requireMember(conv.event_id, actorId);
  const isMemberOfConv = db.conversation_members.some(
    (cm) => cm.conversation_id === conv.id && cm.event_member_id === member.id
  );
  if (!isMemberOfConv) throw new ServiceError("Access denied.", 403);

  const now = new Date().toISOString();
  const unread = db.messages.filter(
    (msg) =>
      msg.conversation_id === conv.id &&
      msg.sender_member_id !== member.id &&
      !db.message_read_receipts.some(
        (rr) => rr.message_id === msg.id && rr.event_member_id === member.id
      )
  );
  for (const msg of unread) {
    db.message_read_receipts.push({
      id: newId("rr"),
      message_id: msg.id,
      event_member_id: member.id,
      read_at: now,
    });
  }
  persistDb(db);
}

// ----------------------------------------------------------------------------
// Gift Progress Tracker (FR-016)
// ----------------------------------------------------------------------------

export function updateMyGiftProgressService(
  eventId: string,
  actorId: string,
  status: GiftProgressStatus
) {
  const member = requireMember(eventId, actorId);
  const assignment = getActiveAssignmentForSanta(eventId, member.id);
  if (!assignment) {
    throw new ServiceError("No active assignment found for this event.", 400);
  }

  const db = getDb();
  const now = new Date().toISOString();
  let progress = db.gift_progress.find((gp) => gp.assignment_id === assignment.id);
  if (!progress) {
    progress = {
      id: newId("gp"),
      assignment_id: assignment.id,
      status,
      updated_at: now,
    };
    db.gift_progress.push(progress);
  } else {
    progress.status = status;
    progress.updated_at = now;
  }
  persistDb(db);
  return progress;
}

// ----------------------------------------------------------------------------
// Server-Authoritative Grand Reveal (FR-018)
// CRITICAL SECURITY INVARIANT:
// - NEVER returns Santa identity before reveal conditions are satisfied on server.
// ----------------------------------------------------------------------------

export function getRevealStatusService(eventId: string, actorId: string) {
  const member = requireMember(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const auth = isRevealAuthorisedNow(event);
  return {
    event_id: event.id,
    event_name: event.name,
    event_status: event.status,
    reveal_at: event.reveal_at,
    reveal_mode: event.configuration.reveal_mode,
    server_now: new Date().toISOString(),
    authorised: auth.authorised,
    reason: auth.reason,
    seconds_until_reveal: auth.secondsUntilReveal,
    is_organiser: member.role === "ORGANISER",
  };
}

export function getMySantaService(eventId: string, actorId: string) {
  const member = requireMember(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const auth = isRevealAuthorisedNow(event);
  if (!auth.authorised) {
    appendAuditLog({
      actorId,
      eventId,
      action: "EARLY_REVEAL_BLOCKED",
      resourceType: "assignments",
      resourceId: eventId,
    });
    throw new ServiceError(
      auth.reason ?? "Grand Reveal is not open yet.",
      403,
      {
        code: "REVEAL_NOT_AUTHORISED",
        seconds_until_reveal: auth.secondsUntilReveal,
      }
    );
  }

  const assignment = getActiveAssignmentForRecipient(eventId, member.id);
  if (!assignment) {
    throw new ServiceError("No assignment found for your membership.", 404);
  }

  const santaMember = db.event_members.find(
    (m) => m.id === assignment.santa_member_id
  );
  const santaProfile = santaMember
    ? db.profiles.find((p) => p.id === santaMember.user_id)
    : null;
  if (!santaMember || !santaProfile) {
    throw new ServiceError("Santa profile unavailable.", 500);
  }

  const myGuess = db.santa_guesses.find(
    (g) => g.event_id === eventId && g.participant_member_id === member.id
  );
  const guessedCorrectly = myGuess
    ? myGuess.guessed_member_id === santaMember.id
    : false;

  if (guessedCorrectly) {
    awardPointsIdempotent({
      eventId,
      participantMemberId: member.id,
      activityType: "CORRECT_SANTA_GUESS",
      referenceId: assignment.id,
      points: POINTS_CATALOG.CORRECT_SANTA_GUESS.points,
    });
  }

  const guessedMember = myGuess
    ? db.event_members.find((m) => m.id === myGuess.guessed_member_id)
    : null;
  const guessedProfile = guessedMember
    ? db.profiles.find((p) => p.id === guessedMember.user_id)
    : null;

  const existingAppreciation = db.appreciation_messages.find(
    (a) =>
      a.event_id === eventId &&
      a.sender_member_id === member.id &&
      a.recipient_member_id === santaMember.id
  );

  return {
    revealed: true,
    santa: {
      member_id: santaMember.id,
      display_name: santaProfile.display_name,
      nickname: santaProfile.nickname,
      avatar_url: santaProfile.avatar_url,
      bio: santaProfile.bio,
    },
    guess_result: myGuess
      ? {
        guessed_name: guessedProfile?.display_name ?? "Unknown",
        confidence_score: myGuess.confidence_score,
        correct: guessedCorrectly,
        points_earned: guessedCorrectly ? POINTS_CATALOG.CORRECT_SANTA_GUESS.points : 0,
      }
      : null,
    appreciation_sent: Boolean(existingAppreciation),
  };
}

// ----------------------------------------------------------------------------
// Clues & Guess Your Santa (FR-012, FR-013)
// ----------------------------------------------------------------------------

export function submitClueService(
  eventId: string,
  actorId: string,
  input: { clue_text: string; release_at?: string; release_now?: boolean }
) {
  const member = requireMember(eventId, actorId);
  const assignment = getActiveAssignmentForSanta(eventId, member.id);
  if (!assignment) {
    throw new ServiceError("You do not have an active assignment yet.", 400);
  }

  const db = getDb();
  const now = new Date().toISOString();
  const releaseNow = input.release_now !== false;
  const clue = {
    id: newId("clue"),
    event_id: eventId,
    assignment_id: assignment.id,
    clue_text: sanitizePlainText(input.clue_text, 280),
    release_at: releaseNow ? now : input.release_at ?? now,
    created_at: now,
    released_at: releaseNow ? now : null,
  };
  db.clues.push(clue);
  persistDb(db);

  // Notify recipient safely
  const recipientMember = db.event_members.find(
    (m) => m.id === assignment.recipient_member_id
  );
  if (recipientMember && releaseNow) {
    createNotification({
      userId: recipientMember.user_id,
      eventId,
      type: "CLUE_RELEASED",
      title: "New Mystery Clue Unlocked!",
      body: "Your Secret Santa just dropped a fresh clue. Can you crack the case?",
      deepLink: `/events/${eventId}/mystery`,
    });
  }

  return clue;
}

export function getMyReceivedCluesService(eventId: string, actorId: string) {
  const member = requireMember(eventId, actorId);
  const assignment = getActiveAssignmentForRecipient(eventId, member.id);
  if (!assignment) return [];

  const db = getDb();
  const nowMs = Date.now();
  return db.clues
    .filter(
      (c) =>
        c.assignment_id === assignment.id &&
        (c.released_at !== null || new Date(c.release_at).getTime() <= nowMs)
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c, idx) => ({
      id: c.id,
      clue_number: idx + 1,
      clue_text: c.clue_text,
      released_at: c.released_at ?? c.release_at,
    }));
}

export function submitSantaGuessService(
  eventId: string,
  actorId: string,
  input: { guessed_member_id: string; confidence_score?: number | null; lock?: boolean }
) {
  const member = requireMember(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  if (isRevealAuthorisedNow(event).authorised) {
    throw new ServiceError("Predictions are closed because Grand Reveal has begun.", 400);
  }

  if (input.guessed_member_id === member.id) {
    throw new ServiceError("You cannot guess yourself as your own Secret Santa!", 400);
  }

  const candidate = db.event_members.find(
    (m) =>
      m.id === input.guessed_member_id &&
      m.event_id === eventId &&
      (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
  );
  if (!candidate) {
    throw new ServiceError("Selected candidate is not an eligible member of this circle.", 400);
  }

  const now = new Date().toISOString();
  let guess = db.santa_guesses.find(
    (g) => g.event_id === eventId && g.participant_member_id === member.id
  );
  if (guess?.locked_at) {
    throw new ServiceError("Your final prediction is already locked in.", 400);
  }

  if (!guess) {
    guess = {
      id: newId("guess"),
      event_id: eventId,
      participant_member_id: member.id,
      guessed_member_id: input.guessed_member_id,
      confidence_score: input.confidence_score ?? 70,
      locked_at: input.lock ? now : null,
      created_at: now,
      updated_at: now,
    };
    db.santa_guesses.push(guess);
  } else {
    guess.guessed_member_id = input.guessed_member_id;
    guess.confidence_score = input.confidence_score ?? guess.confidence_score;
    if (input.lock) guess.locked_at = now;
    guess.updated_at = now;
  }

  persistDb(db);

  awardPointsIdempotent({
    eventId,
    participantMemberId: member.id,
    activityType: "SUBMIT_SANTA_PREDICTION",
    referenceId: eventId,
    points: POINTS_CATALOG.SUBMIT_SANTA_PREDICTION.points,
  });

  // Never indicate correctness before Grand Reveal!
  return {
    id: guess.id,
    guessed_member_id: guess.guessed_member_id,
    confidence_score: guess.confidence_score,
    locked_at: guess.locked_at,
    updated_at: guess.updated_at,
  };
}

// ----------------------------------------------------------------------------
// Organiser Dashboard Aggregate View (FR-023)
// CRITICAL: Exposes ONLY aggregate readiness — NEVER assignments or messages!
// ----------------------------------------------------------------------------

export function getOrganiserDashboardService(eventId: string, actorId: string) {
  requireOrganiser(eventId, actorId);
  const db = getDb();
  const event = db.events.find((e) => e.id === eventId);
  if (!event) throw new ServiceError("Event not found.", 404);

  const excludeOrganiser = Boolean(event.configuration.exclude_organiser_from_draw);
  const members = db.event_members
    .filter(
      (m) =>
        m.event_id === eventId &&
        m.membership_status !== "REMOVED" &&
        (!excludeOrganiser || m.role !== "ORGANISER")
    )
    .map((m) => {
      const profile = db.profiles.find((p) => p.id === m.user_id);
      const wishlistCount = db.wishlist_items.filter(
        (w) => w.user_id === m.user_id
      ).length;
      const prefCount = db.user_preferences.filter(
        (p) => p.user_id === m.user_id
      ).length;
      return {
        member_id: m.id,
        user_id: m.user_id,
        username: profile?.username ?? profile?.email ?? "",
        display_name: profile?.display_name ?? "Participant",
        avatar_url: profile?.avatar_url ?? null,
        role: m.role,
        membership_status: m.membership_status,
        onboarding_completed: profile?.onboarding_completed ?? false,
        discovery_completed: m.discovery_completed || prefCount >= 3,
        wishlist_count: wishlistCount,
        joined_at: m.joined_at,
      };
    });

  const published = getPublishedDrawVersion(eventId);
  const activeAssignments = published
    ? db.assignments.filter((a) => a.draw_version_id === published.id)
    : [];

  // Aggregate gifting readiness (never tied to who has whom!)
  const readinessCounts: Record<GiftProgressStatus, number> = {
    NOT_STARTED: 0,
    EXPLORING_IDEAS: 0,
    GIFT_SELECTED: 0,
    GIFT_PURCHASED: 0,
    GIFT_PREPARED: 0,
    READY_FOR_EXCHANGE: 0,
    GIFT_DELIVERED: 0,
  };
  for (const a of activeAssignments) {
    const gp = db.gift_progress.find((g) => g.assignment_id === a.id);
    const status = gp?.status ?? "NOT_STARTED";
    readinessCounts[status] += 1;
  }

  const readyOrDelivered =
    readinessCounts.GIFT_PREPARED +
    readinessCounts.READY_FOR_EXCHANGE +
    readinessCounts.GIFT_DELIVERED;
  const readinessPercent =
    activeAssignments.length > 0
      ? Math.round((readyOrDelivered / activeAssignments.length) * 100)
      : 0;

  const activeInvitations = db.event_invitations
    .filter((i) => i.event_id === eventId && !i.revoked_at)
    .map((i) => ({
      id: i.id,
      expires_at: i.expires_at,
      usage_count: i.usage_count,
      maximum_uses: i.maximum_uses,
      created_at: i.created_at,
    }));

  const exclusions = db.matching_exclusions
    .filter((ex) => ex.event_id === eventId)
    .map((ex) => {
      const giver = members.find((m) => m.member_id === ex.giver_member_id);
      const excluded = members.find(
        (m) => m.member_id === ex.excluded_recipient_member_id
      );
      return {
        id: ex.id,
        giver_member_id: ex.giver_member_id,
        giver_name: giver?.display_name ?? "Member",
        excluded_recipient_member_id: ex.excluded_recipient_member_id,
        excluded_name: excluded?.display_name ?? "Member",
      };
    });

  const eventConvs = db.conversations.filter((c) => c.event_id === eventId);
  const convIds = new Set(eventConvs.map((c) => c.id));
  const totalMessagesCount = db.messages.filter((m) =>
    convIds.has(m.conversation_id)
  ).length;

  const eventChallenges = db.challenges.filter((c) => c.event_id === eventId);
  const chalIds = new Set(eventChallenges.map((c) => c.id));
  const totalChallengeCompletions = db.challenge_completions.filter((cc) =>
    chalIds.has(cc.challenge_id)
  ).length;

  const announcements = db.event_announcements
    .filter((a) => a.event_id === eventId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  // Admin match & gift accountability tracker (only when explicitly enabled on event)
  const matchesTracker = event.configuration.admin_can_view_matches
    ? activeAssignments.map((a) => {
      const santaMem = db.event_members.find((m) => m.id === a.santa_member_id);
      const recMem = db.event_members.find((m) => m.id === a.recipient_member_id);
      const santaProfile = santaMem
        ? db.profiles.find((p) => p.id === santaMem.user_id)
        : null;
      const recProfile = recMem
        ? db.profiles.find((p) => p.id === recMem.user_id)
        : null;
      const gp = db.gift_progress.find((g) => g.assignment_id === a.id);
      return {
        assignment_id: a.id,
        santa_user_id: santaProfile?.id ?? "",
        santa_name: santaProfile?.display_name ?? "Participant",
        santa_username: santaProfile?.username ?? "",
        recipient_name: recProfile?.display_name ?? "Participant",
        recipient_username: recProfile?.username ?? "",
        viewed_assignment: a.first_viewed_at !== null,
        gift_status: (gp?.status ?? "NOT_STARTED") as GiftProgressStatus,
        progress_updated_at: gp?.updated_at ?? a.created_at,
      };
    })
    : undefined;

  const adminIds = new Set(
    db.platform_roles
      .filter((r) => r.role === "PLATFORM_ADMIN" && r.revoked_at === null)
      .map((r) => r.user_id)
  );
  const assignedParticipantIds = new Set(
    db.event_members
      .filter(
        (m) =>
          m.role === "PARTICIPANT" &&
          (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
      )
      .map((m) => m.user_id)
  );
  const unassignedUsersCount = db.profiles.filter(
    (p) => !p.is_suspended && !adminIds.has(p.id) && !assignedParticipantIds.has(p.id)
  ).length;

  const allCirclesSummary = db.events.map((ev) => ({
    id: ev.id,
    name: ev.name,
    status: ev.status,
    participant_count: db.event_members.filter(
      (m) =>
        m.event_id === ev.id &&
        m.role === "PARTICIPANT" &&
        (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
    ).length,
  }));

  return {
    event,
    participants: members,
    exclusions,
    invitations: activeInvitations,
    draw: published
      ? {
        version_number: published.version_number,
        published_at: published.published_at,
        viewed_count: activeAssignments.filter((a) => a.first_viewed_at !== null)
          .length,
        total_assignments: activeAssignments.length,
      }
      : null,
    readiness: {
      counts: readinessCounts,
      ready_percentage: readinessPercent,
    },
    analytics: {
      total_participants: members.length,
      discovery_completed_count: members.filter((m) => m.discovery_completed).length,
      wishlist_completed_count: members.filter((m) => m.wishlist_count > 0).length,
      total_messages_exchanged: totalMessagesCount,
      total_challenge_completions: totalChallengeCompletions,
    },
    announcements,
    ...(matchesTracker !== undefined ? { matches_tracker: matchesTracker } : {}),
    all_circles: allCirclesSummary,
    unassigned_users_count: unassignedUsersCount,
    persistent_storage_configured: isPersistentRemoteStoreConfigured(),
  };
}

// ----------------------------------------------------------------------------
// Admin-Level Password Reset & Participant Self-Service Password Change
// ----------------------------------------------------------------------------

export function adminResetUserPasswordService(
  actorId: string,
  targetUserId: string,
  newPassword: string
) {
  requireAdmin(actorId);
  const trimmed = newPassword.trim();
  if (trimmed.length < 6) {
    throw new ServiceError("New password must be at least 6 characters long.", 400);
  }

  const db = getDb();
  const target = db.profiles.find((p) => p.id === targetUserId);
  if (!target) throw new ServiceError("User account not found.", 404);

  target.dev_password_hash = hashDevPassword(trimmed);
  target.updated_at = new Date().toISOString();
  persistDb(db);

  createNotification({
    userId: target.id,
    type: "PASSWORD_RESET",
    title: "Your password was reset by Admin",
    body: "You can now sign in with the new password provided by your Tolaram Secret Santa Admin.",
    deepLink: "/profile",
  });

  appendAuditLog({
    actorId,
    action: "ADMIN_PASSWORD_RESET",
    resourceType: "profiles",
    resourceId: target.id,
  });

  return {
    user_id: target.id,
    username: target.username ?? target.email ?? "",
    display_name: target.display_name,
    reset: true,
  };
}

export function changeOwnPasswordService(
  actorId: string,
  currentPassword: string,
  newPassword: string
) {
  const trimmed = newPassword.trim();
  if (trimmed.length < 6) {
    throw new ServiceError("New password must be at least 6 characters long.", 400);
  }
  const db = getDb();
  const profile = db.profiles.find((p) => p.id === actorId);
  if (!profile) throw new ServiceError("Account not found.", 404);

  if (
    profile.dev_password_hash &&
    !verifyDevPassword(currentPassword, profile.dev_password_hash)
  ) {
    throw new ServiceError("Current password is incorrect.", 401);
  }

  profile.dev_password_hash = hashDevPassword(trimmed);
  profile.updated_at = new Date().toISOString();
  persistDb(db);

  appendAuditLog({
    actorId,
    action: "USER_PASSWORD_CHANGED",
    resourceType: "profiles",
    resourceId: profile.id,
  });

  return { changed: true };
}

// ----------------------------------------------------------------------------
// Preferences, Discovery & Wishlist Helpers (FR-007, FR-008)
// ----------------------------------------------------------------------------

export function savePreferenceService(
  actorId: string,
  input: {
    discovery_card_id: string;
    preference_strength: "LOVE" | "LIKE" | "NOT_FOR_ME" | "SKIP";
    visibility: "ONLY_ME" | "ASSIGNED_SANTA" | "EVENT_PARTICIPANTS";
  }
) {
  const db = getDb();
  const card = db.discovery_cards.find((c) => c.id === input.discovery_card_id);
  if (!card) throw new ServiceError("Discovery card not found.", 404);

  const now = new Date().toISOString();
  let pref = db.user_preferences.find(
    (p) => p.user_id === actorId && p.discovery_card_id === input.discovery_card_id
  );
  if (!pref) {
    pref = {
      id: newId("up"),
      user_id: actorId,
      discovery_card_id: input.discovery_card_id,
      preference_strength: input.preference_strength,
      visibility: input.visibility,
      created_at: now,
      updated_at: now,
    };
    db.user_preferences.push(pref);
  } else {
    pref.preference_strength = input.preference_strength;
    pref.visibility = input.visibility;
    pref.updated_at = now;
  }

  // Recompute gift personality automatically
  const userPrefs = db.user_preferences.filter((p) => p.user_id === actorId);
  const computed = computeGiftPersonality(
    userPrefs,
    db.discovery_cards,
    db.gift_categories
  );

  const existingPers = db.gift_personalities.find((gp) => gp.user_id === actorId);
  if (!existingPers) {
    db.gift_personalities.push({
      id: newId("pers"),
      user_id: actorId,
      personality_type: computed.personalityType,
      preference_summary: computed.preferenceSummary,
      generated_at: now,
      version: 1,
    });
  } else {
    existingPers.personality_type = computed.personalityType;
    existingPers.preference_summary = computed.preferenceSummary;
    existingPers.generated_at = now;
    existingPers.version += 1;
  }

  // Mark discovery_completed on user's event memberships once >= 5 cards rated
  if (userPrefs.length >= 5) {
    for (const mem of db.event_members) {
      if (mem.user_id === actorId) {
        mem.discovery_completed = true;
        awardPointsIdempotent({
          eventId: mem.event_id,
          participantMemberId: mem.id,
          activityType: "COMPLETE_DISCOVERY",
          referenceId: "discovery",
          points: POINTS_CATALOG.COMPLETE_DISCOVERY.points,
        });
      }
    }
  }

  persistDb(db);
  return { preference: pref, personality: computed, total_rated: userPrefs.length };
}

export function createWishlistItemService(
  actorId: string,
  input: {
    category_id?: string | null;
    item_name: string;
    description?: string | null;
    image_url?: string | null;
    product_url?: string | null;
    estimated_price?: number | null;
    currency_code: string;
    priority: number;
    quantity: number;
    notes?: string | null;
    visibility: "ONLY_ME" | "ASSIGNED_SANTA" | "EVENT_PARTICIPANTS";
  }
) {
  const db = getDb();
  const safeUrl = validateSafeExternalUrl(input.product_url);
  const now = new Date().toISOString();
  const item = {
    id: newId("wish"),
    user_id: actorId,
    category_id: input.category_id ?? null,
    item_name: sanitizePlainText(input.item_name, 160),
    description: input.description ? sanitizePlainText(input.description, 500) : null,
    image_url: validateSafeExternalUrl(input.image_url),
    product_url: safeUrl,
    estimated_price: input.estimated_price ?? null,
    currency_code: input.currency_code.toUpperCase(),
    priority: input.priority,
    quantity: input.quantity,
    notes: input.notes ? sanitizePlainText(input.notes, 300) : null,
    visibility: input.visibility,
    created_at: now,
    updated_at: now,
  };
  db.wishlist_items.push(item);
  persistDb(db);

  // Award points idempotently in user's active events
  for (const mem of db.event_members) {
    if (mem.user_id === actorId && mem.membership_status === "CONFIRMED") {
      awardPointsIdempotent({
        eventId: mem.event_id,
        participantMemberId: mem.id,
        activityType: "CREATE_WISHLIST",
        referenceId: "wishlist",
        points: POINTS_CATALOG.CREATE_WISHLIST.points,
      });
    }
  }

  return item;
}

// ----------------------------------------------------------------------------
// Account Deletion Privacy Workflow (FR-001, Section 18.6 & 18.7)
// ----------------------------------------------------------------------------

export function deleteAccountService(actorId: string): void {
  const db = getDb();
  const profile = db.profiles.find((p) => p.id === actorId);
  if (!profile) throw new ServiceError("Account not found.", 404);

  // Remove personal wishlist, constraints, preferences, personalities, notifications, push subs
  db.wishlist_items = db.wishlist_items.filter((w) => w.user_id !== actorId);
  db.gift_constraints = db.gift_constraints.filter((c) => c.user_id !== actorId);
  db.user_preferences = db.user_preferences.filter((p) => p.user_id !== actorId);
  db.gift_personalities = db.gift_personalities.filter((gp) => gp.user_id !== actorId);
  db.notifications = db.notifications.filter((n) => n.user_id !== actorId);
  db.push_subscriptions = db.push_subscriptions.filter((ps) => ps.user_id !== actorId);

  // Anonymise profile record to preserve referential integrity for historical circles
  profile.display_name = "Deleted User";
  profile.nickname = null;
  profile.bio = null;
  profile.avatar_url = null;
  profile.email = undefined;
  profile.country_code = null;
  profile.is_suspended = true;
  profile.updated_at = new Date().toISOString();

  // Notify organisers of any active events where this user was a confirmed member
  const affectedMemberships = db.event_members.filter(
    (m) =>
      m.user_id === actorId &&
      (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
  );
  for (const m of affectedMemberships) {
    m.membership_status = "LEFT";
    const ev = db.events.find((e) => e.id === m.event_id);
    if (ev && ev.owner_id !== actorId) {
      createNotification({
        userId: ev.owner_id,
        eventId: ev.id,
        type: "PARTICIPANT_LEFT",
        title: `A participant left ${ev.name}`,
        body: "Review your organiser dashboard to confirm matching readiness.",
        deepLink: `/events/${ev.id}/organiser`,
      });
    }
  }

  persistDb(db);
  appendAuditLog({
    actorId: null,
    action: "ACCOUNT_DELETED",
    resourceType: "profiles",
    resourceId: actorId,
  });
}

// ----------------------------------------------------------------------------
// Platform Administration (FR-024)
// Never returns private assignments or anonymous message bodies.
// ----------------------------------------------------------------------------

export function getAdminStatisticsService(actorId: string) {
  requireAdmin(actorId);
  const db = getDb();

  const activeStatuses: EventStatus[] = [
    "REGISTRATION_OPEN",
    "REGISTRATION_CLOSED",
    "DRAW_COMPLETED",
    "MYSTERY_PERIOD",
    "GIFT_EXCHANGE",
    "REVEALED",
  ];

  return {
    totals: {
      registered_users: db.profiles.filter((p) => p.display_name !== "Deleted User").length,
      suspended_users: db.profiles.filter((p) => p.is_suspended).length,
      total_events: db.events.length,
      active_events: db.events.filter((e) => activeStatuses.includes(e.status)).length,
      completed_events: db.events.filter(
        (e) => e.status === "COMPLETED" || e.status === "ARCHIVED"
      ).length,
      open_abuse_reports: db.abuse_reports.filter((r) => r.status === "OPEN").length,
    },
    feature_flags: db.feature_flags,
    gift_categories: db.gift_categories,
    abuse_reports: db.abuse_reports.slice(0, 50),
    audit_logs: db.audit_logs.slice(0, 50),
  };
}


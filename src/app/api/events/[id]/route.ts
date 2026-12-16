import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  appendAuditLog,
  createNotification,
  getDb,
  persistDb,
  saveDb,
} from "@/lib/db/store";
import { updateEventSchema } from "@/lib/validation/schemas";
import {
  requireMember,
  requireOrganiser,
  ServiceError,
  transitionEventStatusService,
} from "@/lib/services/likewise-service";
import { sanitizePlainText } from "@/lib/security/sanitize";
import type { GiftProgressStatus } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const member = requireMember(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    const participants = db.event_members
      .filter(
        (m) =>
          m.event_id === id &&
          (m.membership_status === "CONFIRMED" || m.membership_status === "JOINED")
      )
      .map((m) => {
        const p = db.profiles.find((pr) => pr.id === m.user_id);
        return {
          member_id: m.id,
          display_name: p?.display_name ?? "Participant",
          nickname: p?.nickname ?? null,
          avatar_url: p?.privacy_settings.show_avatar_to_circle ? p.avatar_url : null,
          role: m.role,
          discovery_completed: m.discovery_completed,
          is_me: m.user_id === profile.id,
        };
      });

    const announcements = db.event_announcements
      .filter((a) => a.event_id === id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const published = db.draw_versions.find(
      (d) => d.event_id === id && d.status === "PUBLISHED"
    );
    const activeAssignments = published
      ? db.assignments.filter((a) => a.draw_version_id === published.id)
      : [];

    const readyStatuses: GiftProgressStatus[] = [
      "GIFT_PREPARED",
      "READY_FOR_EXCHANGE",
      "GIFT_DELIVERED",
    ];
    const readyCount = activeAssignments.filter((a) => {
      const gp = db.gift_progress.find((g) => g.assignment_id === a.id);
      return gp && readyStatuses.includes(gp.status);
    }).length;

    const myPoints = db.points_ledger
      .filter((p) => p.event_id === id && p.participant_member_id === member.id)
      .reduce((sum, p) => sum + p.points, 0);

    return jsonOk({
      event,
      my_role: member.role,
      my_member_id: member.id,
      my_points: myPoints,
      participants,
      announcements,
      readiness_summary: {
        total_drawn: activeAssignments.length,
        ready_count: readyCount,
        ready_percentage:
          activeAssignments.length > 0
            ? Math.round((readyCount / activeAssignments.length) * 100)
            : 0,
      },
      server_now: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load event.", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = updateEventSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Invalid event update.", 400);
  }

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    const event = db.events.find((e) => e.id === id);
    if (!event) return jsonError("Event not found.", 404);

    const d = parsed.data;
    if (d.status && d.status !== event.status) {
      transitionEventStatusService(id, profile.id, d.status);
    }

    const datesChanged =
      (d.gift_exchange_at && d.gift_exchange_at !== event.gift_exchange_at) ||
      (d.reveal_at && d.reveal_at !== event.reveal_at) ||
      (d.draw_at && d.draw_at !== event.draw_at);

    if (d.name !== undefined) event.name = sanitizePlainText(d.name, 120);
    if (d.description !== undefined)
      event.description = d.description ? sanitizePlainText(d.description, 1000) : null;
    if (d.currency_code !== undefined) event.currency_code = d.currency_code;
    const nextMin = d.minimum_budget ?? event.minimum_budget;
    const nextMax = d.maximum_budget ?? event.maximum_budget;
    if (nextMax < nextMin) {
      return jsonError("Maximum budget must be at least minimum budget.", 400);
    }
    if (d.minimum_budget !== undefined) event.minimum_budget = d.minimum_budget;
    if (d.maximum_budget !== undefined) event.maximum_budget = d.maximum_budget;
    if (d.registration_deadline !== undefined) {
      event.registration_deadline = d.registration_deadline;
      for (const inv of db.event_invitations) {
        if (inv.event_id === id && !inv.revoked_at) {
          inv.expires_at = d.registration_deadline;
        }
      }
    }
    if (d.draw_at !== undefined) event.draw_at = d.draw_at;
    if (d.gift_exchange_at !== undefined) event.gift_exchange_at = d.gift_exchange_at;
    if (d.reveal_at !== undefined) event.reveal_at = d.reveal_at;
    if (d.delivery_method !== undefined) event.delivery_method = d.delivery_method;
    if (d.configuration) {
      event.configuration = {
        ...event.configuration,
        ...(d.configuration as Partial<typeof event.configuration>),
      };
    }
    event.updated_at = new Date().toISOString();

    if (datesChanged) {
      const members = db.event_members.filter(
        (m) => m.event_id === id && m.membership_status === "CONFIRMED"
      );
      for (const m of members) {
        if (m.user_id === profile.id) continue;
        createNotification({
          userId: m.user_id,
          eventId: id,
          type: "EVENT_DATE_CHANGED",
          title: `Timeline updated for ${event.name}`,
          body: "The organiser updated key circle dates. Check the circle page for the latest schedule.",
          deepLink: `/events/${id}`,
        });
      }
    }

    appendAuditLog({
      actorId: profile.id,
      eventId: id,
      action: "EVENT_UPDATED",
      resourceType: "events",
      resourceId: id,
    });
    await saveDb();

    return jsonOk({ event });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not update event.", 500);
  }
}


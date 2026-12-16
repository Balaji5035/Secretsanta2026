import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  appendAuditLog,
  getDb,
  newId,
  saveDb,
} from "@/lib/db/store";
import { hashDevPassword } from "@/lib/security/crypto";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { requireAdmin, ServiceError } from "@/lib/services/likewise-service";
import type { Profile } from "@/types/domain";

/**
 * Admin-only Bulk Import Participants endpoint.
 * Accepts `{ event_id, default_password, raw_lines }` where each line is either:
 *   "Display Name, email@tolaram.com"  OR  "email@tolaram.com"
 */
export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    requireAdmin(profile.id);
    const body = (await req.json().catch(() => null)) as {
      event_id?: string;
      default_password?: string;
      raw_lines?: string;
    } | null;

    const eventId = String(body?.event_id || "").trim();
    const defaultPassword = String(body?.default_password || "").trim();
    const rawLines = String(body?.raw_lines || "").trim();

    if (!eventId) return jsonError("event_id is required.", 400);
    if (defaultPassword.length < 6) {
      return jsonError("Default password must be at least 6 characters.", 400);
    }
    if (!rawLines) {
      return jsonError("Please enter at least one participant line.", 400);
    }

    const db = getDb();
    const event = db.events.find((e) => e.id === eventId);
    if (!event) return jsonError("Circle not found.", 404);

    const lines = rawLines
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let createdCount = 0;
    let enrolledCount = 0;
    let skippedCount = 0;
    const now = new Date().toISOString();

    for (const line of lines) {
      let displayName = "";
      let identifier = "";

      if (line.includes(",")) {
        const parts = line.split(",");
        displayName = sanitizePlainText(parts[0].trim(), 80);
        identifier = sanitizePlainText(parts.slice(1).join(",").trim(), 160).toLowerCase();
      } else if (line.includes("\t")) {
        const parts = line.split("\t");
        displayName = sanitizePlainText(parts[0].trim(), 80);
        identifier = sanitizePlainText(parts[1].trim(), 160).toLowerCase();
      } else {
        identifier = sanitizePlainText(line, 160).toLowerCase();
        const localPart = identifier.split("@")[0] || identifier;
        displayName = localPart
          .split(/[._-]+/)
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
      }

      if (!identifier || identifier.length < 3) {
        skippedCount++;
        continue;
      }

      let target = db.profiles.find(
        (p) =>
          p.username?.toLowerCase() === identifier ||
          p.email?.toLowerCase() === identifier
      );

      if (!target) {
        const email = identifier.includes("@")
          ? identifier
          : `${identifier.replace(/[^a-z0-9._-]/g, "")}@tolaram.christmas`;
        const newProf: Profile = {
          id: newId("prof"),
          auth_user_id: newId("auth"),
          username: identifier,
          email,
          dev_password_hash: hashDevPassword(defaultPassword),
          display_name: displayName || identifier,
          avatar_url: null,
          nickname: (displayName || identifier).split(" ")[0],
          bio: null,
          country_code: null,
          currency_code: "NGN",
          timezone: "Africa/Lagos",
          privacy_settings: {
            show_avatar_to_circle: true,
            show_wishlist_to_santa: true,
            allow_group_reveal_graph: true,
            allow_leaderboard: true,
            email_notifications: true,
            push_notifications: true,
          },
          onboarding_completed: true,
          is_suspended: false,
          created_at: now,
          updated_at: now,
        };
        db.profiles.push(newProf);
        target = newProf;
        createdCount++;
      }

      const existingMem = db.event_members.find(
        (m) => m.event_id === eventId && m.user_id === target!.id
      );
      if (!existingMem) {
        db.event_members.push({
          id: newId("mem"),
          event_id: eventId,
          user_id: target.id,
          role: "PARTICIPANT",
          membership_status: "CONFIRMED",
          joined_at: now,
          confirmed_at: now,
          discovery_completed: false,
          created_at: now,
          updated_at: now,
        });
        enrolledCount++;
      }
    }

    appendAuditLog({
      actorId: profile.id,
      eventId,
      action: "ADMIN_BULK_IMPORT_USERS",
      resourceType: "profiles",
      resourceId: eventId,
      metadata: { createdCount, enrolledCount, skippedCount },
    });
    await saveDb();

    return jsonOk({
      created_count: createdCount,
      enrolled_count: enrolledCount,
      skipped_count: skippedCount,
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not bulk import participants.", 500);
  }
}

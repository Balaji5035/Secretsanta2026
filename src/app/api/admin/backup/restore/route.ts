import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  appendAuditLog,
  getDb,
  restoreDbFromBackup,
  saveDb,
} from "@/lib/db/store";
import type { DatabaseState } from "@/lib/db/demo-seed";
import { requireAdmin, ServiceError } from "@/lib/services/likewise-service";

/**
 * Admin-only BCP Restore endpoint.
 * Accepts either `{ data: DatabaseState }` (downloaded from /api/admin/backup?format=json)
 * or a raw `DatabaseState` JSON object.
 */
export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    requireAdmin(profile.id);
    const body = (await req.json().catch(() => null)) as
      | { data?: Partial<DatabaseState> }
      | Partial<DatabaseState>
      | null;

    const candidate =
      body && "data" in body && body.data ? body.data : (body as Partial<DatabaseState> | null);

    if (
      !candidate ||
      !Array.isArray(candidate.profiles) ||
      !Array.isArray(candidate.events) ||
      !Array.isArray(candidate.event_members)
    ) {
      return jsonError(
        "Invalid BCP backup JSON. Expected profiles, events, and event_members arrays.",
        400
      );
    }

    const currentDb = getDb();
    const existingHashes = new Map(
      currentDb.profiles.map((p) => [p.id, p.dev_password_hash])
    );

    const restoredProfiles = candidate.profiles.map((p) => ({
      ...p,
      dev_password_hash: p.dev_password_hash || existingHashes.get(p.id),
    }));

    const nextDb: DatabaseState = {
      ...currentDb,
      ...candidate,
      profiles: restoredProfiles,
    };

    await restoreDbFromBackup(nextDb);
    appendAuditLog({
      actorId: profile.id,
      eventId: null,
      action: "BCP_BACKUP_RESTORED",
      resourceType: "database",
      resourceId: "json",
      metadata: {
        profiles_count: nextDb.profiles.length,
        events_count: nextDb.events.length,
      },
    });
    await saveDb();

    return jsonOk({
      restored: true,
      profiles_count: nextDb.profiles.length,
      events_count: nextDb.events.length,
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not restore BCP backup.", 500);
  }
}

import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, newId, persistDb } from "@/lib/db/store";
import { exclusionSchema } from "@/lib/validation/schemas";
import { requireOrganiser, ServiceError } from "@/lib/services/likewise-service";
import type { MatchingExclusion } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = exclusionSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Invalid exclusion rule.", 400);

  try {
    requireOrganiser(id, profile.id);
    const { giver_member_id, excluded_recipient_member_id, bidirectional } =
      parsed.data;

    if (giver_member_id === excluded_recipient_member_id) {
      return jsonError("A participant is already excluded from drawing themselves.", 400);
    }

    const db = getDb();
    const now = new Date().toISOString();
    const created: MatchingExclusion[] = [];

    const addPair = (g: string, r: string) => {
      const exists = db.matching_exclusions.some(
        (e) =>
          e.event_id === id &&
          e.giver_member_id === g &&
          e.excluded_recipient_member_id === r
      );
      if (!exists) {
        const rec = {
          id: newId("excl"),
          event_id: id,
          giver_member_id: g,
          excluded_recipient_member_id: r,
          created_by: profile.id,
          created_at: now,
        };
        db.matching_exclusions.push(rec);
        created.push(rec);
      }
    };

    addPair(giver_member_id, excluded_recipient_member_id);
    if (bidirectional) {
      addPair(excluded_recipient_member_id, giver_member_id);
    }
    persistDb(db);
    return jsonOk({ created }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not add exclusion.", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const exclusionId = req.nextUrl.searchParams.get("exclusionId");
  if (!exclusionId) return jsonError("Missing exclusionId.", 400);

  try {
    requireOrganiser(id, profile.id);
    const db = getDb();
    db.matching_exclusions = db.matching_exclusions.filter(
      (e) => !(e.id === exclusionId && e.event_id === id)
    );
    persistDb(db);
    return jsonOk({ deleted: true });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not delete exclusion.", 500);
  }
}


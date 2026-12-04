import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  removeParticipantService,
  ServiceError,
} from "@/lib/services/likewise-service";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; memberId: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id, memberId } = await context.params;

  try {
    removeParticipantService(id, memberId, profile.id);
    await saveDb();
    return jsonOk({ removed: true });
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError("Could not remove participant.", 500);
  }
}


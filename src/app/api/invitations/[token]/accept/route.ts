import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  acceptInvitationService,
  ServiceError,
} from "@/lib/services/likewise-service";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required to join this circle.", 401);
  const { token } = await context.params;

  try {
    const result = acceptInvitationService(token, profile);
    await saveDb();
    return jsonOk(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError("Could not join circle.", 500);
  }
}


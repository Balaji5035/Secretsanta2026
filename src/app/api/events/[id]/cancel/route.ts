import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  ServiceError,
  transitionEventStatusService,
} from "@/lib/services/likewise-service";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const event = transitionEventStatusService(id, profile.id, "CANCELLED");
    return jsonOk({ event });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not cancel event.", 500);
  }
}


import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  ServiceError,
  transitionEventStatusService,
} from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const reopen = Boolean(body.reopen);

  try {
    const event = transitionEventStatusService(
      id,
      profile.id,
      reopen ? "REGISTRATION_OPEN" : "REGISTRATION_CLOSED"
    );
    await saveDb();
    return jsonOk({ event });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not change registration status.", 500);
  }
}


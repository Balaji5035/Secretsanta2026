import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { hydrateDb, saveDb } from "@/lib/db/store";
import {
  previewInvitationService,
  revokeInvitationService,
  ServiceError,
} from "@/lib/services/likewise-service";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`invite-preview:${ip}`, 30, 60_000);
  if (!rl.allowed) return jsonError("Too many requests.", 429);

  await hydrateDb();
  const { token } = await context.params;
  try {
    const preview = previewInvitationService(token);
    return jsonOk({ invitation: preview });
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError("Invalid invitation.", 404);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { token: invitationId } = await context.params;

  try {
    revokeInvitationService(invitationId, profile.id);
    await saveDb();
    return jsonOk({ revoked: true });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not revoke invitation.", 500);
  }
}


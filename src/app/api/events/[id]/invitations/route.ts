import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  createInvitationService,
  ServiceError,
} from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));

  try {
    const invitation = createInvitationService(id, profile.id, {
      expires_at: typeof body.expires_at === "string" ? body.expires_at : undefined,
      maximum_uses: typeof body.maximum_uses === "number" ? body.maximum_uses : undefined,
      revoke_existing: Boolean(body.revoke_existing),
    });
    await saveDb();
    return jsonOk({ invitation }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not generate invitation.", 500);
  }
}


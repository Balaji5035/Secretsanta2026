import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { giftProgressSchema } from "@/lib/validation/schemas";
import {
  getMyRecipientService,
  ServiceError,
  updateMyGiftProgressService,
} from "@/lib/services/likewise-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const data = getMyRecipientService(id, profile.id);
    return jsonOk({
      assigned: data.assigned,
      status: data.assigned ? data.gift_progress : null,
    });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load gift progress.", 500);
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
  const parsed = giftProgressSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Invalid gift progress status.", 400);

  try {
    const progress = updateMyGiftProgressService(
      id,
      profile.id,
      parsed.data.status
    );
    await saveDb();
    return jsonOk({ progress });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not update gift progress.", 500);
  }
}


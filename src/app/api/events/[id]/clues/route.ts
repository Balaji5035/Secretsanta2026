import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { clueSchema } from "@/lib/validation/schemas";
import {
  ServiceError,
  submitClueService,
} from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = clueSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Clue must be between 3 and 280 characters.", 400);
  }

  try {
    const clue = submitClueService(id, profile.id, parsed.data);
    await saveDb();
    return jsonOk({ clue }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not submit clue.", 500);
  }
}


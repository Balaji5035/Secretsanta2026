import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { guessSchema } from "@/lib/validation/schemas";
import {
  ServiceError,
  submitSantaGuessService,
} from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = guessSchema.safeParse(raw);
  if (!parsed.success) return jsonError("Invalid guess payload.", 400);

  try {
    const guess = submitSantaGuessService(id, profile.id, parsed.data);
    await saveDb();
    return jsonOk({ guess });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not save prediction.", 500);
  }
}


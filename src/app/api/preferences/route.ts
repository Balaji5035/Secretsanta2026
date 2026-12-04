import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { preferenceSaveSchema } from "@/lib/validation/schemas";
import { savePreferenceService, ServiceError } from "@/lib/services/likewise-service";

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const body = await req.json().catch(() => null);
  const parsed = preferenceSaveSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid preference submission.", 400, {
      issues: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const result = savePreferenceService(profile.id, parsed.data);
    await saveDb();
    return jsonOk(result);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not save preference.", 500);
  }
}


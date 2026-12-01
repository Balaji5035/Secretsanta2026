import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getMySantaService, ServiceError } from "@/lib/services/likewise-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const result = getMySantaService(id, profile.id);
    return jsonOk(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError("Could not unlock Santa identity.", 500);
  }
}


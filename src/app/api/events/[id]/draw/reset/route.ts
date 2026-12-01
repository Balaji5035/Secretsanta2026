import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { resetDrawService, ServiceError } from "@/lib/services/likewise-service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));

  try {
    const result = await resetDrawService(
      id,
      profile.id,
      Boolean(body.confirm_notify_participants)
    );
    return jsonOk(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError("Could not reset draw.", 500);
  }
}


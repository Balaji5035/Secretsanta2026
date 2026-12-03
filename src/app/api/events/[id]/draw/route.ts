import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  executeAndPublishDrawService,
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
  const publish = body.publish !== false;

  try {
    const result = await executeAndPublishDrawService(id, profile.id, publish);
    await saveDb();
    return jsonOk(result, 201);
  } catch (err) {
    if (err instanceof ServiceError) {
      return jsonError(err.message, err.status, err.details);
    }
    return jsonError((err as Error).message || "Could not run draw.", 500);
  }
}


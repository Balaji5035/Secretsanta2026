import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import {
  adminResetUserPasswordService,
  ServiceError,
} from "@/lib/services/likewise-service";

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const body = await req.json().catch(() => ({}));
  const targetUserId = String(body.user_id || "");
  const newPassword = String(body.new_password || "");

  if (!targetUserId || !newPassword) {
    return jsonError("Both user_id and new_password are required.", 400);
  }

  try {
    const result = adminResetUserPasswordService(
      profile.id,
      targetUserId,
      newPassword
    );
    await saveDb();
    return jsonOk(result);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not reset password.", 500);
  }
}


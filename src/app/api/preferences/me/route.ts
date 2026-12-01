import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const preferences = db.user_preferences.filter((p) => p.user_id === profile.id);
  return jsonOk({ preferences });
}


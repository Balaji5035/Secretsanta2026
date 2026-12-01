import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { requireAdmin, ServiceError } from "@/lib/services/likewise-service";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    requireAdmin(profile.id);
    const db = getDb();
    return jsonOk({ reports: db.abuse_reports });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load reports.", 500);
  }
}


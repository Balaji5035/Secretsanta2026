import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, persistDb } from "@/lib/db/store";

export async function POST() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const now = new Date().toISOString();
  for (const n of db.notifications) {
    if (n.user_id === profile.id && n.read_at === null) {
      n.read_at = now;
    }
  }
  persistDb(db);
  return jsonOk({ read_all: true });
}


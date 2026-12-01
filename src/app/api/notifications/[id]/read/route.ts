import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, persistDb } from "@/lib/db/store";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const db = getDb();
  const notif = db.notifications.find(
    (n) => n.id === id && n.user_id === profile.id
  );
  if (!notif) return jsonError("Notification not found.", 404);

  notif.read_at = new Date().toISOString();
  persistDb(db);
  return jsonOk({ notification: notif });
}


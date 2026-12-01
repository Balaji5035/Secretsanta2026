import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const notifications = db.notifications
    .filter((n) => n.user_id === profile.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 60);

  const unreadCount = notifications.filter((n) => n.read_at === null).length;
  return jsonOk({ notifications, unread_count: unreadCount });
}


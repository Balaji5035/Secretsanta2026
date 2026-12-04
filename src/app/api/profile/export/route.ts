import { NextResponse } from "next/server";
import {
  getCurrentProfile,
  jsonError,
  sanitizeProfileForClient,
} from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";

/** NDPA / GDPR Data Export Request (BRD Section 18.6) */
export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const payload = {
    exported_at: new Date().toISOString(),
    profile: sanitizeProfileForClient(profile),
    gift_personalities: db.gift_personalities.filter((g) => g.user_id === profile.id),
    preferences: db.user_preferences.filter((p) => p.user_id === profile.id),
    wishlist_items: db.wishlist_items.filter((w) => w.user_id === profile.id),
    gift_constraints: db.gift_constraints.filter((c) => c.user_id === profile.id),
    memberships: db.event_members.filter((m) => m.user_id === profile.id),
    notifications: db.notifications.filter((n) => n.user_id === profile.id),
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="tolaram-santa-data-export.json"`,
      "Cache-Control": "no-store, private",
    },
  });
}


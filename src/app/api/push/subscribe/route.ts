import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, newId, persistDb } from "@/lib/db/store";

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  if (!endpoint.startsWith("https://")) {
    return jsonError("Invalid push subscription endpoint.", 400);
  }

  const db = getDb();
  const existing = db.push_subscriptions.find(
    (s) => s.user_id === profile.id && s.endpoint === endpoint
  );
  if (!existing) {
    db.push_subscriptions.push({
      id: newId("push"),
      user_id: profile.id,
      endpoint,
      subscription_data: body,
      created_at: new Date().toISOString(),
      revoked_at: null,
    });
    persistDb(db);
  }
  return jsonOk({ subscribed: true }, 201);
}


import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, newId, persistDb } from "@/lib/db/store";
import { giftConstraintSchema } from "@/lib/validation/schemas";
import { sanitizePlainText } from "@/lib/security/sanitize";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  return jsonOk({
    constraints: db.gift_constraints.filter((c) => c.user_id === profile.id),
  });
}

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const raw = await req.json().catch(() => null);
  const parsed = giftConstraintSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Invalid gift preference constraint.", 400);
  }

  const db = getDb();
  const constraint = {
    id: newId("gc"),
    user_id: profile.id,
    constraint_type: parsed.data.constraint_type,
    description: sanitizePlainText(parsed.data.description, 240),
    visibility: parsed.data.visibility,
    created_at: new Date().toISOString(),
  };
  db.gift_constraints.push(constraint);
  persistDb(db);
  return jsonOk({ constraint }, 201);
}

export async function DELETE(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return jsonError("Missing constraint id.", 400);

  const db = getDb();
  db.gift_constraints = db.gift_constraints.filter(
    (c) => !(c.id === id && c.user_id === profile.id)
  );
  persistDb(db);
  return jsonOk({ deleted: true });
}


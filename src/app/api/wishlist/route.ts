import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, saveDb } from "@/lib/db/store";
import { wishlistItemSchema } from "@/lib/validation/schemas";
import { createWishlistItemService, ServiceError } from "@/lib/services/likewise-service";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const db = getDb();
  const items = db.wishlist_items
    .filter((w) => w.user_id === profile.id)
    .sort((a, b) => a.priority - b.priority);
  const constraints = db.gift_constraints.filter((c) => c.user_id === profile.id);
  const categories = db.gift_categories.filter((c) => c.active);

  return jsonOk({ items, constraints, categories });
}

export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const raw = await req.json().catch(() => null);
  const parsed = wishlistItemSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Invalid wishlist item.", 400, {
      issues: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const item = createWishlistItemService(profile.id, parsed.data);
    await saveDb();
    return jsonOk({ item }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError((err as Error).message || "Could not create item.", 400);
  }
}


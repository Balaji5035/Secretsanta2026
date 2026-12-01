import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, persistDb } from "@/lib/db/store";
import { wishlistItemSchema } from "@/lib/validation/schemas";
import { sanitizePlainText, validateSafeExternalUrl } from "@/lib/security/sanitize";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const db = getDb();
  const item = db.wishlist_items.find((w) => w.id === id && w.user_id === profile.id);
  if (!item) return jsonError("Wishlist item not found.", 404);

  const raw = await req.json().catch(() => null);
  const parsed = wishlistItemSchema.partial().safeParse(raw);
  if (!parsed.success) {
    return jsonError("Invalid update.", 400);
  }

  const d = parsed.data;
  if (d.item_name !== undefined) item.item_name = sanitizePlainText(d.item_name, 160);
  if (d.description !== undefined)
    item.description = d.description ? sanitizePlainText(d.description, 500) : null;
  if (d.product_url !== undefined) {
    try {
      item.product_url = validateSafeExternalUrl(d.product_url);
    } catch (e) {
      return jsonError((e as Error).message, 400);
    }
  }
  if (d.estimated_price !== undefined) item.estimated_price = d.estimated_price;
  if (d.currency_code !== undefined) item.currency_code = d.currency_code;
  if (d.priority !== undefined) item.priority = d.priority;
  if (d.quantity !== undefined) item.quantity = d.quantity;
  if (d.notes !== undefined) item.notes = d.notes ? sanitizePlainText(d.notes, 300) : null;
  if (d.visibility !== undefined) item.visibility = d.visibility;
  if (d.category_id !== undefined) item.category_id = d.category_id;
  item.updated_at = new Date().toISOString();
  persistDb(db);

  return jsonOk({ item });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const db = getDb();
  const before = db.wishlist_items.length;
  db.wishlist_items = db.wishlist_items.filter(
    (w) => !(w.id === id && w.user_id === profile.id)
  );
  if (db.wishlist_items.length === before) {
    return jsonError("Wishlist item not found.", 404);
  }
  persistDb(db);
  return jsonOk({ deleted: true });
}


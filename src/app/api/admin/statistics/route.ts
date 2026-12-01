import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import {
  getAdminStatisticsService,
  requireAdmin,
  ServiceError,
} from "@/lib/services/likewise-service";
import { appendAuditLog, getDb, persistDb } from "@/lib/db/store";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    const stats = getAdminStatisticsService(profile.id);
    return jsonOk(stats);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load admin statistics.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    requireAdmin(profile.id);
    const body = await req.json().catch(() => ({}));
    const db = getDb();

    if (body.type === "feature_flag" && typeof body.feature_key === "string") {
      const flag = db.feature_flags.find((f) => f.feature_key === body.feature_key);
      if (!flag) return jsonError("Feature flag not found.", 404);
      flag.enabled = Boolean(body.enabled);
      flag.updated_at = new Date().toISOString();
      persistDb(db);
      appendAuditLog({
        actorId: profile.id,
        action: "FEATURE_FLAG_UPDATED",
        resourceType: "feature_flags",
        resourceId: flag.id,
        metadata: { feature_key: flag.feature_key, enabled: flag.enabled },
      });
      return jsonOk({ flag });
    }

    if (body.type === "category" && typeof body.category_id === "string") {
      const cat = db.gift_categories.find((c) => c.id === body.category_id);
      if (!cat) return jsonError("Category not found.", 404);
      cat.active = Boolean(body.active);
      persistDb(db);
      appendAuditLog({
        actorId: profile.id,
        action: "CATEGORY_UPDATED",
        resourceType: "gift_categories",
        resourceId: cat.id,
        metadata: { name: cat.name, active: cat.active },
      });
      return jsonOk({ category: cat });
    }

    return jsonError("Unsupported admin update.", 400);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Admin update failed.", 500);
  }
}


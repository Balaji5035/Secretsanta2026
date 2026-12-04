import { cookies } from "next/headers";
import { DEV_SESSION_COOKIE, getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { deleteAccountService, ServiceError } from "@/lib/services/likewise-service";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/auth/supabase";

export async function DELETE() {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  try {
    deleteAccountService(profile.id);
    await saveDb();
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) await supabase.auth.signOut();
    }
    const cookieStore = await cookies();
    cookieStore.delete(DEV_SESSION_COOKIE);
    return jsonOk({ deleted: true });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Unable to delete account.", 500);
  }
}


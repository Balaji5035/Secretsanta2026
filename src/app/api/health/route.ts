import { jsonOk } from "@/lib/auth/session";
import { isProductionEnvironment, isSupabaseConfigured } from "@/lib/auth/supabase";

export async function GET() {
  return jsonOk({
    status: "ok",
    service: "likewise-secretly-yours",
    environment: isProductionEnvironment() ? "production" : "development",
    database_mode: isSupabaseConfigured() ? "supabase" : "local_dev",
    server_time_utc: new Date().toISOString(),
  });
}


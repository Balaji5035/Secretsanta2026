import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import {
  buildCleanChristmasState,
  buildDemoDatabaseState,
  type DatabaseState,
} from "./demo-seed";
import { isProductionEnvironment, isSupabaseConfigured } from "@/lib/auth/supabase";

// ============================================================================
// Persistence Store & Transactional Mutex Engine
// Supports:
// 1. Upstash Redis / Vercel KV REST API (UPSTASH_REDIS_REST_URL / KV_REST_API_URL)
//    so all Vercel serverless instances share the exact same live user & event data.
// 2. Local atomic JSON file (data/dev-store.json) with mtime change detection.
// 3. Isolated in-memory store during automated tests (process.env.VITEST).
// ============================================================================

const STORE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "tolaram-santa-data")
  : path.join(process.cwd(), "data");
const STORE_PATH = path.join(STORE_DIR, "dev-store.json");
const REMOTE_REDIS_KEY = "tolaram_secret_santa_db_v2";
const REMOTE_BACKUP_KEY = "tolaram_secret_santa_db_v2_backup";

const globalForStore = globalThis as unknown as {
  __likewiseDb?: DatabaseState;
  __likewiseDbMtime?: number;
  __likewiseDrawLocks?: Set<string>;
  __likewiseHydratedFromRemote?: boolean;
};

function getSupabaseStoreConfig(): { url: string; serviceKey: string } | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

function getRedisRestConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ""
  ).replace(/\/+$/, "");
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    "";
  if (!url || !token) return null;
  return { url, token };
}

export function isPersistentRemoteStoreConfigured(): boolean {
  return Boolean(
    getSupabaseStoreConfig() || getRedisRestConfig() || isSupabaseConfigured()
  );
}

function ensureLocks(): Set<string> {
  if (!globalForStore.__likewiseDrawLocks) {
    globalForStore.__likewiseDrawLocks = new Set<string>();
  }
  return globalForStore.__likewiseDrawLocks;
}

export function isLocalDevMode(): boolean {
  if (isProductionEnvironment()) {
    if (
      !isSupabaseConfigured() &&
      !getSupabaseStoreConfig() &&
      !getRedisRestConfig()
    ) {
      throw new Error(
        "CRITICAL: Configure Supabase or Upstash Redis/Vercel KV environment variables in production."
      );
    }
    return false;
  }
  return !isSupabaseConfigured();
}

/**
 * Hydrates the latest database state from Upstash Redis / Vercel KV (if configured)
 * or disk so separate serverless lambdas NEVER overwrite newly registered users.
 */
export async function hydrateDb(): Promise<DatabaseState> {
  if (process.env.VITEST) {
    return getDb();
  }

  // 1. Prefer Supabase Postgres (Option 1) if SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured
  const supa = getSupabaseStoreConfig();
  if (supa) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(
          `${supa.url}/rest/v1/app_state?key=in.(${REMOTE_REDIS_KEY},${REMOTE_BACKUP_KEY})&select=key,data`,
          {
            headers: {
              apikey: supa.serviceKey,
              Authorization: `Bearer ${supa.serviceKey}`,
            },
            cache: "no-store",
          }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{ key: string; data: DatabaseState }>;
          const primary = rows.find((r) => r.key === REMOTE_REDIS_KEY)?.data;
          const backup = rows.find((r) => r.key === REMOTE_BACKUP_KEY)?.data;
          const chosen = primary ?? backup;
          const redisFallback = getRedisRestConfig();

          // One-time auto-migration: if Supabase is empty or only has the default admin seed,
          // check if Upstash Redis still holds live participants and migrate them into Supabase.
          if (redisFallback && (!chosen || chosen.profiles.length <= 1)) {
            for (const rKey of [REMOTE_REDIS_KEY, REMOTE_BACKUP_KEY]) {
              try {
                const rRes = await fetch(`${redisFallback.url}/get/${rKey}`, {
                  headers: { Authorization: `Bearer ${redisFallback.token}` },
                  cache: "no-store",
                });
                if (rRes.ok) {
                  const rJson = (await rRes.json()) as {
                    result?: string | DatabaseState | null;
                  };
                  if (rJson.result) {
                    const rParsed = (
                      typeof rJson.result === "string"
                        ? JSON.parse(rJson.result)
                        : rJson.result
                    ) as DatabaseState;
                    if (
                      rParsed &&
                      Array.isArray(rParsed.profiles) &&
                      rParsed.profiles.length > 1 &&
                      Array.isArray(rParsed.events)
                    ) {
                      globalForStore.__likewiseHydratedFromRemote = true;
                      persistDb(rParsed, true);
                      await flushDbToRemote(rParsed);
                      return rParsed;
                    }
                  }
                }
              } catch {
                // Ignore and fall through cleanly
              }
            }
          }

          if (chosen && Array.isArray(chosen.profiles) && Array.isArray(chosen.events)) {
            globalForStore.__likewiseHydratedFromRemote = true;
            persistDb(chosen, true);
            if (!primary && backup) {
              await flushDbToRemote(chosen);
            }
            return chosen;
          }
          // Neither primary nor backup exists yet — seed once and flush
          globalForStore.__likewiseHydratedFromRemote = true;
          const db = getDb();
          await flushDbToRemote(db);
          return db;
        }
        console.error("Supabase app_state GET failed:", res.status);
      } catch (err) {
        console.error("Supabase app_state GET error:", err);
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    if (globalForStore.__likewiseDb) {
      return globalForStore.__likewiseDb;
    }
    throw new Error("Database temporarily unavailable. Please retry in a moment.");
  }

  // 2. Fallback to Upstash Redis / Vercel KV if configured
  const redis = getRedisRestConfig();
  if (redis) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${redis.url}/get/${REMOTE_REDIS_KEY}`, {
          headers: { Authorization: `Bearer ${redis.token}` },
          cache: "no-store",
        });
        if (res.ok) {
          const json = (await res.json()) as { result?: string | DatabaseState | null };
          if (json.result) {
            const parsed = (
              typeof json.result === "string" ? JSON.parse(json.result) : json.result
            ) as DatabaseState;
            if (parsed && Array.isArray(parsed.profiles) && Array.isArray(parsed.events)) {
              globalForStore.__likewiseHydratedFromRemote = true;
              persistDb(parsed, true);
              return parsed;
            }
          } else if (json.result === null) {
            // Check shadow backup key before ever seeding an empty state
            try {
              const bRes = await fetch(`${redis.url}/get/${REMOTE_BACKUP_KEY}`, {
                headers: { Authorization: `Bearer ${redis.token}` },
                cache: "no-store",
              });
              if (bRes.ok) {
                const bJson = (await bRes.json()) as {
                  result?: string | DatabaseState | null;
                };
                if (bJson.result) {
                  const backupParsed = (
                    typeof bJson.result === "string"
                      ? JSON.parse(bJson.result)
                      : bJson.result
                  ) as DatabaseState;
                  if (
                    backupParsed &&
                    Array.isArray(backupParsed.profiles) &&
                    Array.isArray(backupParsed.events)
                  ) {
                    globalForStore.__likewiseHydratedFromRemote = true;
                    persistDb(backupParsed, true);
                    await flushDbToRemote(backupParsed);
                    return backupParsed;
                  }
                }
              }
            } catch {
              // Fall through to initial seed only if backup also unavailable
            }

            // Key does not exist in Redis yet — seed once and flush
            globalForStore.__likewiseHydratedFromRemote = true;
            const db = getDb();
            await flushDbToRemote(db);
            return db;
          }
        } else {
          console.error("Remote Redis GET failed:", res.status);
        }
      } catch (err) {
        console.error("Remote Redis GET error:", err);
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    // Never seed an empty state and allow writes to overwrite Redis if remote read failed
    if (globalForStore.__likewiseDb) {
      return globalForStore.__likewiseDb;
    }
    throw new Error("Database temporarily unavailable. Please retry in a moment.");
  }

  return getDb();
}

export async function flushDbToRemote(db: DatabaseState): Promise<void> {
  if (process.env.VITEST) return;

  const supa = getSupabaseStoreConfig();
  if (supa) {
    if (!globalForStore.__likewiseHydratedFromRemote) {
      console.error("Refused Supabase app_state UPSERT from unhydrated serverless instance.");
      return;
    }
    try {
      const nowIso = new Date().toISOString();
      const rows = [
        { key: REMOTE_REDIS_KEY, data: db, updated_at: nowIso },
        ...(db.profiles.length > 1
          ? [{ key: REMOTE_BACKUP_KEY, data: db, updated_at: nowIso }]
          : []),
      ];
      const res = await fetch(`${supa.url}/rest/v1/app_state?on_conflict=key`, {
        method: "POST",
        headers: {
          apikey: supa.serviceKey,
          Authorization: `Bearer ${supa.serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify(rows),
        cache: "no-store",
      });
      if (!res.ok) {
        console.error("Supabase app_state UPSERT failed:", res.status);
      }
    } catch (err) {
      console.error("Supabase app_state UPSERT error:", err);
    }
    return;
  }

  const redis = getRedisRestConfig();
  if (!redis) return;
  if (!globalForStore.__likewiseHydratedFromRemote) {
    console.error("Refused remote Redis SET from unhydrated serverless instance.");
    return;
  }

  try {
    const serialized = JSON.stringify(db);
    // Use canonical Upstash / Vercel KV command array endpoint for reliable JSON persistence
    const res = await fetch(redis.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["SET", REMOTE_REDIS_KEY, serialized]),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("Remote Redis SET failed:", res.status);
    }

    // Keep an automatic shadow backup whenever real participants exist (>1 profile)
    if (db.profiles.length > 1) {
      await fetch(redis.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redis.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(["SET", REMOTE_BACKUP_KEY, serialized]),
        cache: "no-store",
      }).catch(() => {});
    }
  } catch (err) {
    console.error("Remote Redis SET error:", err);
  }
}

export async function restoreDbFromBackup(nextDb: DatabaseState): Promise<void> {
  globalForStore.__likewiseHydratedFromRemote = true;
  persistDb(nextDb, true);
  await flushDbToRemote(nextDb);
}

export function getDb(): DatabaseState {
  if (process.env.VITEST) {
    if (!globalForStore.__likewiseDb) {
      globalForStore.__likewiseDb = buildDemoDatabaseState();
    }
    return globalForStore.__likewiseDb;
  }

  // Always check disk mtime in local / shared-tmp environments so concurrent workers never read stale data
  try {
    if (fs.existsSync(STORE_PATH)) {
      const stat = fs.statSync(STORE_PATH);
      if (
        !globalForStore.__likewiseDb ||
        globalForStore.__likewiseDbMtime !== stat.mtimeMs
      ) {
        const raw = fs.readFileSync(STORE_PATH, "utf-8");
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.profiles) && Array.isArray(parsed.events)) {
          globalForStore.__likewiseDb = parsed;
          globalForStore.__likewiseDbMtime = stat.mtimeMs;
          return parsed;
        }
      }
    }
  } catch {
    // Fall through
  }

  if (globalForStore.__likewiseDb) {
    return globalForStore.__likewiseDb;
  }

  const seeded =
    process.env.ENABLE_DEMO_SEED === "true"
      ? buildDemoDatabaseState()
      : buildCleanChristmasState();
  globalForStore.__likewiseDb = seeded;
  // Never overwrite remote store from a synchronous fallback seed; hydrateDb() seeds only when empty
  persistDb(seeded, Boolean(getSupabaseStoreConfig() || getRedisRestConfig()));
  return seeded;
}

export function persistDb(db: DatabaseState, skipRemote = false): void {
  globalForStore.__likewiseDb = db;
  if (process.env.VITEST) return;

  try {
    fs.mkdirSync(STORE_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db), "utf-8");
    fs.renameSync(tmpPath, STORE_PATH);
    globalForStore.__likewiseDbMtime = fs.statSync(STORE_PATH).mtimeMs;
  } catch {
    // Non-fatal on read-only FS
  }

  if (!skipRemote) {
    // Fire-and-forget sync for synchronous callers; async routes await saveDb()
    void flushDbToRemote(db);
  }
}

export async function saveDb(): Promise<void> {
  const db = globalForStore.__likewiseDb ?? getDb();
  persistDb(db, true);
  await flushDbToRemote(db);
}

export function resetTestDb(customState?: DatabaseState): DatabaseState {
  const next = customState ?? buildDemoDatabaseState();
  globalForStore.__likewiseDb = next;
  return next;
}

export async function withEventDrawLock<T>(
  eventId: string,
  fn: () => Promise<T> | T
): Promise<T> {
  const locks = ensureLocks();
  if (locks.has(eventId)) {
    throw new Error("A draw operation is already in progress for this event. Please wait.");
  }
  locks.add(eventId);
  try {
    return await fn();
  } finally {
    locks.delete(eventId);
  }
}

export function newId(prefix?: string): string {
  const uuid = crypto.randomUUID();
  return prefix ? `${prefix}-${uuid}` : uuid;
}

export function appendAuditLog(params: {
  actorId: string | null;
  eventId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
}): void {
  const db = getDb();
  const safeMetadata: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params.metadata ?? {})) {
    if (
      /password|secret|token|message|body|santa_member_id|recipient_member_id/i.test(k)
    ) {
      continue;
    }
    safeMetadata[k] = v;
  }

  db.audit_logs.unshift({
    id: newId("audit"),
    actor_id: params.actorId,
    event_id: params.eventId ?? null,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId,
    metadata: safeMetadata,
    timestamp: new Date().toISOString(),
  });
  persistDb(db);
}

export function createNotification(params: {
  userId: string;
  eventId?: string | null;
  type: string;
  title: string;
  body: string;
  deepLink: string;
}): void {
  const db = getDb();
  db.notifications.unshift({
    id: newId("notif"),
    user_id: params.userId,
    event_id: params.eventId ?? null,
    notification_type: params.type,
    title: params.title,
    body: params.body,
    deep_link: params.deepLink,
    read_at: null,
    created_at: new Date().toISOString(),
  });
  persistDb(db);
}

export function awardPointsIdempotent(params: {
  eventId: string;
  participantMemberId: string;
  activityType: string;
  referenceId: string;
  points: number;
}): boolean {
  const db = getDb();
  const exists = db.points_ledger.some(
    (p) =>
      p.event_id === params.eventId &&
      p.participant_member_id === params.participantMemberId &&
      p.activity_type === params.activityType &&
      p.reference_id === params.referenceId
  );
  if (exists) return false;

  db.points_ledger.push({
    id: newId("pts"),
    event_id: params.eventId,
    participant_member_id: params.participantMemberId,
    activity_type: params.activityType,
    reference_id: params.referenceId,
    points: params.points,
    created_at: new Date().toISOString(),
  });
  persistDb(db);
  return true;
}

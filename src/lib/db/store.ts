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
// - In production (APPLICATION_ENVIRONMENT=production), Supabase MUST be
//   configured; the local file datastore is strictly blocked.
// - On Vercel preview/staging without Supabase, uses writable os.tmpdir().
// - In local development / automated tests without Supabase credentials,
//   persists atomically to data/dev-store.json (or isolated in-memory during tests).
// ============================================================================

const STORE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "likewise-data")
  : path.join(process.cwd(), "data");
const STORE_PATH = path.join(STORE_DIR, "dev-store.json");

const globalForStore = globalThis as unknown as {
  __likewiseDb?: DatabaseState;
  __likewiseDrawLocks?: Set<string>;
};

function ensureLocks(): Set<string> {
  if (!globalForStore.__likewiseDrawLocks) {
    globalForStore.__likewiseDrawLocks = new Set<string>();
  }
  return globalForStore.__likewiseDrawLocks;
}

export function isLocalDevMode(): boolean {
  if (isProductionEnvironment()) {
    if (!isSupabaseConfigured()) {
      throw new Error(
        "CRITICAL: Supabase environment variables are required in production. Local dev mode is strictly disabled."
      );
    }
    return false;
  }
  return !isSupabaseConfigured();
}

export function getDb(): DatabaseState {
  if (isProductionEnvironment() && !isSupabaseConfigured()) {
    throw new Error("Local datastore cannot be used in production.");
  }

  if (globalForStore.__likewiseDb) {
    return globalForStore.__likewiseDb;
  }

  if (process.env.VITEST) {
    globalForStore.__likewiseDb = buildDemoDatabaseState();
    return globalForStore.__likewiseDb;
  }

  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.profiles) && Array.isArray(parsed.events)) {
        globalForStore.__likewiseDb = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through to seed fresh state if file is unreadable
  }

  const seeded =
    process.env.ENABLE_DEMO_SEED === "true"
      ? buildDemoDatabaseState()
      : buildCleanChristmasState();
  globalForStore.__likewiseDb = seeded;
  persistDb(seeded);
  return seeded;
}

export function persistDb(db: DatabaseState): void {
  globalForStore.__likewiseDb = db;
  if (process.env.VITEST) return; // Keep tests fast & isolated in memory

  try {
    fs.mkdirSync(STORE_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db), "utf-8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Non-fatal in read-only environments
  }
}

export function resetTestDb(customState?: DatabaseState): DatabaseState {
  const next = customState ?? buildDemoDatabaseState();
  globalForStore.__likewiseDb = next;
  return next;
}

/**
 * Per-event atomic execution lock preventing concurrent Secret Santa draw races.
 */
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
  // Strip any accidentally passed sensitive keys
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


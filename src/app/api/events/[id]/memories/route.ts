import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { getDb, newId, saveDb } from "@/lib/db/store";
import { memorySchema } from "@/lib/validation/schemas";
import { requireMember, ServiceError } from "@/lib/services/likewise-service";
import { sanitizePlainText, validateImageUpload } from "@/lib/security/sanitize";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const member = requireMember(id, profile.id);
    const db = getDb();

    const memories = db.event_memories
      .filter(
        (m) =>
          m.event_id === id &&
          (m.visibility === "EVENT_ONLY" || m.user_id === profile.id)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((m) => {
        const author = db.profiles.find((p) => p.id === m.user_id);
        return {
          ...m,
          author_name: author?.display_name ?? "Member",
          is_mine: m.user_id === profile.id,
        };
      });

    const appreciations = db.appreciation_messages
      .filter(
        (a) =>
          a.event_id === id &&
          (a.visibility === "EVENT_CIRCLE" ||
            a.sender_member_id === member.id ||
            a.recipient_member_id === member.id)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((a) => {
        const sender = db.event_members.find((em) => em.id === a.sender_member_id);
        const rec = db.event_members.find((em) => em.id === a.recipient_member_id);
        const senderP = sender ? db.profiles.find((p) => p.id === sender.user_id) : null;
        const recP = rec ? db.profiles.find((p) => p.id === rec.user_id) : null;
        return {
          id: a.id,
          sender_name: senderP?.display_name ?? "Member",
          recipient_name: recP?.display_name ?? "Santa",
          message: a.message,
          visibility: a.visibility,
          created_at: a.created_at,
        };
      });

    return jsonOk({ memories, appreciations });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load event memories.", 500);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = memorySchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Please provide a valid image (up to 5MB) and optional caption.", 400);
  }

  try {
    requireMember(id, profile.id);
    const dataUrl = parsed.data.image_data_url;
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(dataUrl);
    if (!match) {
      return jsonError("Only JPEG, PNG, WebP, or GIF images are accepted.", 400);
    }
    const mimeType = match[1];
    const approxBytes = Math.ceil((match[2].length * 3) / 4);
    validateImageUpload(mimeType, approxBytes, match[2]);

    const db = getDb();
    const memory = {
      id: newId("memry"),
      event_id: id,
      user_id: profile.id,
      image_storage_path: dataUrl,
      caption: parsed.data.caption ? sanitizePlainText(parsed.data.caption, 400) : null,
      reactions: {},
      visibility: parsed.data.visibility,
      created_at: new Date().toISOString(),
    };
    db.event_memories.unshift(memory);
    await saveDb();
    return jsonOk({ memory }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError((err as Error).message || "Could not upload memory.", 400);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const memoryId = String(body.memory_id || "");
  const emoji = String(body.emoji || "").slice(0, 8);
  if (!memoryId || !emoji) return jsonError("Missing memory_id or emoji.", 400);

  try {
    requireMember(id, profile.id);
    const db = getDb();
    const mem = db.event_memories.find((m) => m.id === memoryId && m.event_id === id);
    if (!mem) return jsonError("Memory not found.", 404);
    const list = mem.reactions[emoji] ?? [];
    if (list.includes(profile.id)) {
      mem.reactions[emoji] = list.filter((u) => u !== profile.id);
    } else {
      mem.reactions[emoji] = [...list, profile.id];
    }
    await saveDb();
    return jsonOk({ memory: mem });
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not react to memory.", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const memoryId = req.nextUrl.searchParams.get("memoryId");
  if (!memoryId) return jsonError("Missing memoryId.", 400);

  const db = getDb();
  const before = db.event_memories.length;
  db.event_memories = db.event_memories.filter(
    (m) => !(m.id === memoryId && m.event_id === id && m.user_id === profile.id)
  );
  if (db.event_memories.length === before) {
    return jsonError("Memory not found or you do not own it.", 404);
  }
  await saveDb();
  return jsonOk({ deleted: true });
}


import { NextRequest } from "next/server";
import { getCurrentProfile, jsonError, jsonOk } from "@/lib/auth/session";
import { saveDb } from "@/lib/db/store";
import { sendMessageSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  getConversationMessagesService,
  sendAnonymousMessageService,
  ServiceError,
} from "@/lib/services/likewise-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);
  const { id } = await context.params;

  try {
    const data = getConversationMessagesService(id, profile.id);
    return jsonOk(data);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not load messages.", 500);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) return jsonError("Authentication required.", 401);

  const rl = checkRateLimit(`msg:${profile.id}`, 15, 60_000);
  if (!rl.allowed) {
    return jsonError(
      `Slow down a little! You can send more messages in ${rl.retryAfterSeconds}s.`,
      429
    );
  }

  const { id } = await context.params;
  const raw = await req.json().catch(() => null);
  const parsed = sendMessageSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError("Message must be between 1 and 1500 characters.", 400);
  }

  try {
    const message = sendAnonymousMessageService(id, profile.id, parsed.data.body);
    await saveDb();
    return jsonOk({ message }, 201);
  } catch (err) {
    if (err instanceof ServiceError) return jsonError(err.message, err.status);
    return jsonError("Could not send message.", 500);
  }
}


import crypto from "crypto";

/** Generate a 256-bit cryptographically secure random URL-safe token. */
export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/** Generate a human-friendly 8-character uppercase join code (no confusing 0/O/I/1). */
export function generateJoinCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** SHA-256 hex digest for storing invite tokens & join codes safely (never plaintext). */
export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw.trim()).digest("hex");
}

/** Generate an event-specific anonymous identifier that cannot be correlated with user IDs. */
export function generateAnonymousIdentifier(role: "SANTA" | "RECIPIENT"): string {
  const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
  return role === "SANTA"
    ? `Secret Santa #${randomHex.slice(0, 4)}`
    : `Gift Recipient #${randomHex.slice(0, 4)}`;
}

/** Sign a compact payload with HMAC-SHA256 for dev session cookies. */
export function signValue(payload: string, secret: string): string {
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySignedValue(signed: string, secret: string): string | null {
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = signed.slice(0, dot);
  const sig = signed.slice(dot + 1);
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return payload;
}

/** Scrypt password hashing with per-password random 16-byte salt. */
export function hashDevPassword(password: string, salt?: string): string {
  const effectiveSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, effectiveSalt, 32).toString("hex");
  return `${effectiveSalt}:${derived}`;
}

export function verifyDevPassword(password: string, storedHash?: string): boolean {
  if (!storedHash) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derivedHex = crypto.scryptSync(password, salt, 32).toString("hex");
  const a = Buffer.from(derivedHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}


// ============================================================================
// Input Sanitization & SSRF-Safe External URL Validation
// ============================================================================

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /^\[?fc/i,
  /^\[?fd/i,
  /^\[?fe80:/i,
];

/** Strip control characters & excessive whitespace from user-provided plain text. */
export function sanitizePlainText(input: string, maxLength = 1500): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, maxLength);
}

/** Validate external URLs against XSS (javascript:) and SSRF (private/loopback hosts). */
export function validateSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http and https URLs are permitted.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (PRIVATE_IP_PATTERNS.some((re) => re.test(hostname))) {
    throw new Error("Private or local network URLs are not permitted.");
  }

  return parsed.toString();
}

/** Validate uploaded image MIME types, magic bytes & byte size limits (max 5 MB). */
export function validateImageUpload(
  mimeType: string,
  byteLength: number,
  base64Payload?: string
): void {
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (!allowed.has(mimeType)) {
    throw new Error("Unsupported image type. Please upload JPEG, PNG, WebP, or GIF.");
  }
  const maxBytes = 5 * 1024 * 1024;
  if (byteLength <= 0 || byteLength > maxBytes) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }

  if (base64Payload) {
    const buf = Buffer.from(base64Payload.slice(0, 32), "base64");
    const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    const isGif =
      buf.length >= 4 &&
      buf[0] === 0x47 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x38;
    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP";

    const validMagic =
      (mimeType === "image/jpeg" && isJpeg) ||
      (mimeType === "image/png" && isPng) ||
      (mimeType === "image/gif" && isGif) ||
      (mimeType === "image/webp" && isWebp);

    if (!validMagic) {
      throw new Error("File contents do not match the declared image format.");
    }
  }
}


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

/** Validate uploaded image MIME types & byte size limits (max 5 MB). */
export function validateImageUpload(mimeType: string, byteLength: number): void {
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (!allowed.has(mimeType)) {
    throw new Error("Unsupported image type. Please upload JPEG, PNG, WebP, or GIF.");
  }
  const maxBytes = 5 * 1024 * 1024;
  if (byteLength <= 0 || byteLength > maxBytes) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }
}


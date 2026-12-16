// ============================================================================
// Multi-Currency (ISO 4217) & Timezone Formatting Utilities
// ============================================================================

export const SUPPORTED_CURRENCIES = [
  { code: "NGN", symbol: "₦", label: "Nigerian Naira (NGN)" },
] as const;

export function formatCurrency(amount: number, currencyCode = "NGN"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode.toUpperCase(),
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencyCode.toUpperCase()} ${amount.toLocaleString()}`;
  }
}

export function formatBudgetRange(
  min: number,
  max: number,
  currencyCode = "NGN"
): string {
  if (min === 0 && max === 0) return "Open budget";
  if (min === max) return formatCurrency(max, currencyCode);
  return `${formatCurrency(min, currencyCode)} – ${formatCurrency(max, currencyCode)}`;
}

export function formatDateTimeInTimezone(
  isoUtc: string,
  timeZone?: string,
  options?: Intl.DateTimeFormatOptions
): string {
  try {
    const date = new Date(isoUtc);
    if (Number.isNaN(date.getTime())) return isoUtc;
    const tz =
      timeZone ||
      (typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "UTC");
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: tz,
      ...options,
    }).format(date);
  } catch {
    return new Date(isoUtc).toUTCString();
  }
}

export function formatDateShort(isoUtc: string, timeZone?: string): string {
  try {
    const date = new Date(isoUtc);
    const tz =
      timeZone ||
      (typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "UTC");
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: tz,
    }).format(date);
  } catch {
    return isoUtc.slice(0, 10);
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}


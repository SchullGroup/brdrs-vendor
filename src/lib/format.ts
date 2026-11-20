import type { Branch } from "@/store/vendor-store";

const timeZone = "Africa/Lagos";

const dayMonth = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone });
const dayMonthYear = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", timeZone });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });

// 194400 → "NGN 194,400"
export function formatMoney(amount: number) {
  return `NGN ${amount.toLocaleString("en-US")}`;
}

// ISO date or date-time → "9 Oct"
export function formatShortDate(iso: string) {
  const p = Object.fromEntries(dayMonth.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${p.day} ${p.month}`;
}

// ISO date or date-time → "9 Oct 2026"
export function formatDate(iso: string) {
  const p = Object.fromEntries(dayMonthYear.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${p.day} ${p.month} ${p.year}`;
}

// ISO date-time → "19:30"
export function formatTime(iso: string) {
  return time.format(new Date(iso));
}

// Bytes → "1.2 MB", or "48 KB" under 1 MB
export function formatFileSize(bytes: number) {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// → "12 Marina, Lagos Island, Lagos, Nigeria"
export function formatAddress({ street, city, country }: Branch["address"]) {
  return [street, city, country].filter(Boolean).join(", ");
}

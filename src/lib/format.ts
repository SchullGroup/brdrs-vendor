import { weekdayShortLabel } from "@/lib/labels";
import { weekdays, type Branch, type Weekday } from "@/store/vendor-store";

const timeZone = "Africa/Lagos";

const dayMonth = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone });
const dayMonthYear = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", timeZone });
const longDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone,
});
const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone,
});
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });

// 194400 → "NGN 194,400"
export function formatMoney(amount: number, currency = "NGN") {
  return `${currency} ${amount.toLocaleString("en-US")}`;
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

// ISO date or date-time → "Fri, 9 Oct 2026"
export function formatLongDate(iso: string) {
  const p = Object.fromEntries(longDate.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

// ISO date or date-time → "Friday, 9 October 2026"
export function formatFullDate(iso: string) {
  const p = Object.fromEntries(fullDate.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

// Two ISO dates → "5–11 Oct 2026", "28 Sep – 4 Oct 2026" or "29 Dec 2026 – 4 Jan 2027"
export function formatDateRange(from: string, to: string) {
  const parts = (iso: string) =>
    Object.fromEntries(dayMonthYear.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  const a = parts(from);
  const b = parts(to);
  if (from === to) return formatDate(from);
  if (a.year !== b.year) return `${formatDate(from)} – ${formatDate(to)}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${formatDate(to)}`;
  return `${a.day}–${formatDate(to)}`;
}

// Two ISO dates → "5–11 Oct" or "28 Sep–4 Oct"
export function formatShortDateRange(from: string, to: string) {
  const a = formatShortDate(from);
  const b = formatShortDate(to);
  if (a === b) return a;
  const [day, month] = a.split(" ");
  return month === b.split(" ")[1] ? `${day}–${b}` : `${a}–${b}`;
}

// ISO date-time → its date in Lagos, "2026-10-09"
export function lagosDay(iso: string) {
  return isoDay.format(new Date(iso));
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

// Runs of consecutive days share a range: ["sat", "sun"] → "Sat–Sun"; ["mon", "wed", "thu"] → "Mon, Wed–Thu"
export function formatDays(days: Weekday[]) {
  const runs: Weekday[][] = [];
  weekdays.forEach((day, i) => {
    if (!days.includes(day)) return;
    const last = runs.at(-1);
    if (last && last.at(-1) === weekdays[i - 1]) last.push(day);
    else runs.push([day]);
  });
  return runs
    .map((run) => (run.length === 1 ? weekdayShortLabel[run[0]] : `${weekdayShortLabel[run[0]]}–${weekdayShortLabel[run.at(-1)!]}`))
    .join(", ");
}

// → "12 Marina, Lagos Island, Lagos, Nigeria"
export function formatAddress({ street, city, country }: Branch["address"]) {
  return [street, city, country].filter(Boolean).join(", ");
}

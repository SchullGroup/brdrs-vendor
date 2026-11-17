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

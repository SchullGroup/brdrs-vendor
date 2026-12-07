import type { BookingListItem, BookingStatus, PaymentStatus, Stay } from "@/lib/api/bookings";

// Group Trip bookings have their own page (screen 14).
export const bookingHref = (b: Pick<BookingListItem, "id" | "type">) =>
  b.type === "GROUP" ? `/bookings/group?id=${b.id}` : `/bookings/details?id=${b.id}`;

// Status text colour in tables and headings.
export const statusTextClass: Record<BookingStatus, string> = {
  REQUESTED: "text-warning",
  CONFIRMED: "text-success",
  COMPLETED: "text-success",
  NO_SHOW: "text-muted",
  DECLINED: "text-muted",
  CANCELLED: "text-muted",
};

// Calendar entry background.
export const statusCardClass: Record<BookingStatus, string> = {
  REQUESTED: "bg-warning-soft",
  CONFIRMED: "bg-brand-soft",
  COMPLETED: "bg-brand-soft",
  NO_SHOW: "bg-subtle",
  DECLINED: "bg-subtle",
  CANCELLED: "bg-subtle",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  AUTHORIZED: "Authorized",
  CAPTURED: "Captured",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
  DISPUTED: "Disputed",
  VOIDED: "Released",
};

export const guests = (n: number) => `${n} ${n === 1 ? "guest" : "guests"}`;
export const nights = (n: number) => `${n} ${n === 1 ? "night" : "nights"}`;

// A stay's rooms: "2 × Deluxe king", or "2 rooms" once the room type is gone.
export const rooms = ({ rooms, roomType }: Stay) =>
  roomType ? `${rooms} × ${roomType}` : `${rooms} ${rooms === 1 ? "room" : "rooms"}`;

// ("2026-10-07", 3) → "2026-10-10"
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// "Nneoma Ibe" → "Nneoma"
export const firstName = (name: string) => name.split(" ")[0];

// "Africa/Lagos" → "WAT"; other zones get the browser's short name ("GMT+1").
export function zoneLabel(timeZone: string) {
  if (timeZone === "Africa/Lagos") return "WAT";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "short" }).formatToParts(new Date());
  return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

// ISO date-time → "7 Oct · 09:12" in the vendor's time zone
export function at(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(new Date(iso));
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.day} ${p.month} · ${p.hour}:${p.minute}`;
}

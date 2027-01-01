import type { Tone } from "@/kit/kit";
import type { BookingListItem, BookingStatus, PaymentStatus, Stay } from "@/lib/api/bookings";

// Group Trip bookings have their own page (screen 14). So does a request from one guest, until it's answered.
export const bookingHref = (b: Pick<BookingListItem, "id" | "type"> & { status?: BookingStatus }) =>
  `/bookings/${b.type === "GROUP" ? "group" : b.status === "REQUESTED" ? "request" : "details"}?id=${b.id}`;

export const bookingTone: Record<BookingStatus, Tone> = {
  REQUESTED: "warn",
  CONFIRMED: "good",
  COMPLETED: "plain",
  NO_SHOW: "bad",
  DECLINED: "plain",
  CANCELLED: "plain",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  AUTHORIZED: "On hold",
  CAPTURED: "Paid",
  PARTIALLY_REFUNDED: "Part refunded",
  REFUNDED: "Refunded",
  DISPUTED: "Disputed",
  VOIDED: "Not charged",
};

export const paymentTone: Record<PaymentStatus, Tone> = {
  AUTHORIZED: "warn",
  CAPTURED: "good",
  PARTIALLY_REFUNDED: "plain",
  REFUNDED: "plain",
  DISPUTED: "bad",
  VOIDED: "plain",
};

// (2, "passengers") → "2 passengers". `group` is the business's own word for them.
export const guests = (n: number, group = "guests") => `${n} ${n === 1 ? group.slice(0, -1) : group}`;
export const nights = (n: number) => `${n} ${n === 1 ? "night" : "nights"}`;

// A stay's rooms: "Deluxe king", "2 × Deluxe king", or "2 rooms" once the room type is gone.
export const rooms = ({ rooms, roomType }: Stay) =>
  roomType ? (rooms === 1 ? roomType : `${rooms} × ${roomType}`) : `${rooms} ${rooms === 1 ? "room" : "rooms"}`;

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

// ISO date-time → "7 Oct, 09:12" in the vendor's time zone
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
  return `${p.day} ${p.month}, ${p.hour}:${p.minute}`;
}

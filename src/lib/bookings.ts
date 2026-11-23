import { lagosDay } from "@/lib/format";
import { lagosDate, type Booking } from "@/store/vendor-store";

export type PendingStatus = Extract<Booking["status"], "requested" | "group_request">;

// A request isn't a booking until the vendor accepts it.
export const isPending = (b: Booking): b is Booking & { status: PendingStatus } =>
  b.status === "requested" || b.status === "group_request";

const byStart = (a: Booking, b: Booking) => a.startsAt.localeCompare(b.startsAt);

// The branch's accepted bookings dated today (Africa/Lagos), including no-shows.
export function todaysBookings(bookings: Booking[], branchId: string) {
  const today = lagosDate(0);
  return bookings
    .filter((b) => b.branchId === branchId && lagosDay(b.startsAt) === today)
    .filter((b) => b.status === "confirmed" || b.status === "no_show")
    .sort(byStart);
}

// The branch's requests waiting for the vendor to accept or decline, soonest first.
export function pendingRequests(bookings: Booking[], branchId: string) {
  return bookings.filter((b) => b.branchId === branchId).filter(isPending).sort(byStart);
}

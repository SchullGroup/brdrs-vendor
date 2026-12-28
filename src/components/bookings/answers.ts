import { useRequests, type RequestState } from "@/features/selling/bookings/store";
import type { BookingListItem, BookingStatus } from "@/lib/api/bookings";
import { bookingHref } from "./status";

/* Requests are answered on /bookings/request, which keeps its answers in the browser until it calls the API.
   These make the booking lists agree with it. Anything that page doesn't know opens the booking itself, where
   accepting and declining go to the API. TODO(backend): drop this file once /bookings/request does the same. */
const outcome: Partial<Record<RequestState, { status: BookingStatus; statusLabel: string; actionLabel: string }>> = {
  accepted: { status: "CONFIRMED", statusLabel: "Confirmed", actionLabel: "View booking" },
  declined: { status: "DECLINED", statusLabel: "Declined", actionLabel: "View booking" },
  withdrawn: { status: "CANCELLED", statusLabel: "Cancelled", actionLabel: "View booking" },
  proposed: { status: "REQUESTED", statusLabel: "Waiting for the guest", actionLabel: "View request" },
};

export function useAnswers() {
  const requests = useRequests();
  const stateOf = (reference: string) => requests.find((r) => r.ref === reference)?.state;
  return {
    waiting: (reference: string) => (stateOf(reference) ?? "waiting") === "waiting",
    settle: <T extends BookingListItem>(b: T): T => ({ ...b, ...(b.status === "REQUESTED" && outcome[stateOf(b.reference) ?? "waiting"]) }),
    href: (b: Pick<BookingListItem, "id" | "type" | "reference"> & { status?: BookingStatus }) =>
      stateOf(b.reference) && (b.status ?? "REQUESTED") === "REQUESTED" ? `/bookings/request?ref=${b.reference}` : bookingHref(b),
  };
}

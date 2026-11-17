import type { BookingStatus, PayoutStatus } from "@/store/vendor-store";

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  scheduled: "Scheduled",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
};

export const bookingStatusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  group_request: "Group request",
  confirmed: "Confirmed",
  no_show: "No-show",
};

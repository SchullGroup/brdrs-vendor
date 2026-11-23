import type { BookingStatus } from "@/store/vendor-store";

export const bookingHref = (id: string) => `/bookings/details?id=${id}`;

// Status text colour in tables and headings.
export const statusTextClass: Record<BookingStatus, string> = {
  confirmed: "text-success",
  requested: "text-warning",
  group_request: "text-warning",
  no_show: "text-muted",
  declined: "text-muted",
};

// Calendar entry background.
export const statusCardClass: Record<BookingStatus, string> = {
  confirmed: "bg-brand-soft",
  requested: "bg-warning-soft",
  group_request: "bg-warning-soft",
  no_show: "bg-subtle",
  declined: "bg-subtle",
};

export const guests = (n: number) => `${n} ${n === 1 ? "guest" : "guests"}`;

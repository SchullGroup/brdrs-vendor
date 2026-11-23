import type { Booking, BookingStatus } from "@/store/vendor-store";

// Group Trip bookings have their own page (screen 14).
export const bookingHref = (b: Pick<Booking, "id" | "group">) =>
  b.group ? `/bookings/group?id=${b.id}` : `/bookings/details?id=${b.id}`;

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

// Who messages are addressed to: the organizer for a group, else the guest. "Nneoma Ibe" → "Nneoma"
export const contactFirstName = (b: Pick<Booking, "name" | "group">) => (b.group?.organizer ?? b.name).split(" ")[0];

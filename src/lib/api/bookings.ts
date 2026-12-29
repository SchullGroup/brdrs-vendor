"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

// Shapes from BRDRS-BACKEND vendorBookingService. Dates are "YYYY-MM-DD", times "HH:mm" in the
// vendor's time zone, money is a plain number in `currency`.

export type BookingStatus = "REQUESTED" | "CONFIRMED" | "DECLINED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
export type BookingType = "INDIVIDUAL" | "GROUP";
export type PaymentStatus = "AUTHORIZED" | "CAPTURED" | "PARTIALLY_REFUNDED" | "REFUNDED" | "DISPUTED" | "VOIDED";

export type BookingListItem = {
  id: string; // UUID: what /vendor/bookings/:id takes
  reference: string; // "SK-1048"
  type: BookingType;
  status: BookingStatus;
  statusLabel: string; // "Group request" for a group REQUESTED
  actionLabel: string; // "Review request", "Review group", "View booking"
  guestName: string;
  date: string;
  startTime: string;
  endTime: string;
  partySize: number;
  branch: { id: string; name: string };
  groupTripId: string | null;
  // Hotel stays: `date` is the check-in and the times are the room type's check-in and check-out.
  stay: Stay | null;
  hasSpecialRequests: boolean;
  imageUrl?: string | null; // TODO(backend): a photo of the room, table or trip they booked
  offeredAnotherTime?: boolean; // TODO(backend): a requested booking with an open reschedule proposal
};

export type Stay = {
  checkInDate: string;
  checkOutDate: string; // the morning the guest leaves: the last night is the day before
  nights: number;
  roomOfferingId: string;
  roomType: string | null; // null once the room type is deleted
  rooms: number;
};

export type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type BookingList = {
  today: string;
  bookings: BookingListItem[];
  pendingRequests: number;
  pagination: Pagination;
};

export type BookingCalendar = {
  branch: { id: string; name: string };
  weekStart: string; // a Monday
  weekEnd: string;
  previousWeekStart: string;
  nextWeekStart: string;
  days: { date: string; day: string; isToday: boolean }[];
  serviceTimes: { lunch: string[]; dinner: string[] };
  items: BookingListItem[]; // declined and cancelled bookings are left out
};

// Can the party be seated at that time? (vendorAvailabilityService.check)
export type AvailabilityCheck = {
  available: boolean;
  closed: boolean;
  seatsAvailable: number;
  suggestedTables: string[];
  headline: string; // "Table 04 available", "Not enough capacity"
  message: string;
};

// Can the rooms be held on every night of a stay? (vendorAvailabilityService.checkStay)
export type StayCheck = {
  available: boolean;
  roomsAvailable: number; // the fewest free on any night
  nights: { date: string; total: number; booked: number; blocked: boolean; available: number }[];
  headline: string; // "Deluxe king available", "Not enough rooms"
  message: string;
};

export type BookingAction = "ACCEPT" | "RESCHEDULE" | "DECLINE" | "CANCEL"; // TODO(backend): CANCEL

export type PendingReschedule = {
  id: string;
  proposedDate: string; // ISO date-time at UTC midnight
  proposedCheckOutDate: string | null; // stays only, the same form
  proposedTotal?: number | null; // TODO(backend): what the stay would cost, when the vendor changed the price with the nights
  startTime: string;
  endTime: string;
  durationMinutes: number;
  tableLabels: string[];
  reason: string | null;
  message: string | null;
  notifyGuest: boolean;
  createdAt: string; // ISO date-time
};

export type BookingDetail = BookingListItem & {
  guest: { name: string; email: string | null; phone: string | null };
  reservation: {
    date: string;
    dateLabel: string; // "Fri, 9 Oct 2026"
    startTime: string;
    endTime: string;
    timezone: string; // IANA
    partySize: number;
    branch: { id: string; name: string };
    tableLabels: string[]; // empty until accepted
    reservedSeats: number | null;
    assignedArea: string | null;
  };
  specialRequests: {
    dietary: string | null;
    accessibility: string | null;
    occasionAndNotes: string | null;
    kitchenNote: string | null;
  };
  items: { id: string; name: string; quantity: number; unitLabel: string; unitPrice: number; total: number }[];
  totalAmount: number;
  currency: string;
  decision: {
    availability: AvailabilityCheck | StayCheck | null; // only while REQUESTED; StayCheck for a stay
    allowedActions: BookingAction[];
    note: string;
    declineReason: string | null;
    decidedAt: string | null;
  };
  pendingReschedule: PendingReschedule | null;
  customerNotifications: {
    requestReceivedAt: string; // ISO date-time
    email: string | null; // "Email delivered"
    confirmation: string; // "Waiting for acceptance", "Sent", or the status
    reminder: string; // "24 hours before arrival" or "Off"
  };
  payment: {
    status: PaymentStatus | null;
    reference: string | null; // "TX-1048"
    amount: number;
    currency: string;
    note: string | null;
  };
  group: {
    tripId: string | null;
    tripName: string | null;
    organizer: { name: string; email: string } | null;
    roomBlocks: unknown;
    order: string[]; // "Weekend brunch: 12 × NGN 12,000"
    allocation: {
      tables: { label: string; seats: number; service: string; status: "ASSIGNED" | "AVAILABLE" }[];
      reservedSeats: number;
      assignedArea: string | null;
      note: string | null; // "Table 04 and Table 05 can be joined. 12 of 32 seats will be allocated."
    };
  } | null;
};

export type RescheduleOptions = {
  date: string;
  dateLabel: string;
  partySize: number;
  slots: { time: string; seatsAvailable: number; fits: boolean; isCurrent: boolean }[];
  // Only when a time is asked for.
  tables: { label: string; seats: number; typeId: string; typeName: string; status: "TAKEN" | "AVAILABLE" }[];
  suggestedTables: string[];
  durations: number[]; // minutes
  availability: AvailabilityCheck | null;
};

// A stay keeps its room type and number of rooms; only the dates move.
export type StayOptions = {
  kind: "STAY";
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  roomType: string;
  rooms: number;
  current: { checkInDate: string; checkOutDate: string; nights: number };
  nightly: { date: string; roomsAvailable: number; blocked: boolean; fits: boolean }[];
  availability: { available: boolean; roomsAvailable: number; headline: string; message: string };
};

export type ListBookingsParams = {
  branchId?: string;
  from?: string;
  to?: string;
  status?: BookingStatus;
  type?: BookingType;
  search?: string;
  page?: number;
  limit?: number;
};

// null: nothing to ask for.
export function useBookingList(params: ListBookingsParams | null) {
  return useQuery({
    queryKey: ["bookings", "list", params],
    queryFn: () => api.get<BookingList>("/vendor/bookings", { query: params ?? {} }),
    enabled: params !== null,
    placeholderData: keepPreviousData, // keep the rows while a search or page loads
  });
}

export function useBookingCalendar(branchId: string | undefined, weekStart: string) {
  return useQuery({
    queryKey: ["bookings", "calendar", branchId, weekStart],
    queryFn: () => api.get<BookingCalendar>("/vendor/bookings/calendar", { query: { branchId, weekStart } }),
    placeholderData: keepPreviousData,
  });
}

const bookingQuery = (id: string) => ({
  queryKey: ["bookings", "detail", id],
  queryFn: () => api.get<BookingDetail>(`/vendor/bookings/${id}`),
});

export function useBooking(id: string) {
  return useQuery({ ...bookingQuery(id), enabled: id !== "" });
}

// Several at once, for a short list that needs each guest's note and amount.
export function useBookings(ids: string[]) {
  return useQueries({ queries: ids.map(bookingQuery) }).map((q) => q.data);
}

export function useRescheduleOptions(id: string, date: string, time: string | null) {
  return useQuery({
    queryKey: ["bookings", "reschedule-options", id, date, time],
    queryFn: () =>
      api.get<RescheduleOptions>(`/vendor/bookings/${id}/reschedule-options`, { query: { date, time } }),
    placeholderData: keepPreviousData,
  });
}

// For a stay: `date` is the new check-in.
export function useStayRescheduleOptions(id: string, date: string, checkOut: string) {
  return useQuery({
    queryKey: ["bookings", "reschedule-options", id, date, checkOut],
    queryFn: () =>
      api.get<StayOptions>(`/vendor/bookings/${id}/reschedule-options`, { query: { date, checkOut } }),
    placeholderData: keepPreviousData,
  });
}

// A decision changes the booking, the lists, the calendar, what's free, the overview and the booking's payment.
function useInvalidateBookings() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["availability"] }),
      queryClient.invalidateQueries({ queryKey: ["overview"] }),
      queryClient.invalidateQueries({ queryKey: ["payments"] }),
    ]);
}

export type AcceptInput = { tableLabels?: string[]; reservedSeats?: number; assignedArea?: string; kitchenNote?: string };

// Captures the payment and sends the guest the confirmation.
export function useAcceptBooking(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (input: AcceptInput) => api.post<BookingDetail>(`/vendor/bookings/${id}/accept`, input),
    onSuccess: invalidate,
  });
}

// Releases the payment hold and tells the guest.
export function useDeclineBooking(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (input: { reason?: string; message?: string }) =>
      api.post<BookingDetail>(`/vendor/bookings/${id}/decline`, input),
    onSuccess: invalidate,
  });
}

// Calls off a confirmed booking: the guest is told and gets everything back.
// TODO(backend): POST /vendor/bookings/:id/cancel doesn't exist yet. Only the practice server answers it.
export function useCancelBooking(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (input: { reason: string; message: string }) => api.post<BookingDetail>(`/vendor/bookings/${id}/cancel`, input),
    onSuccess: invalidate,
  });
}

export type RescheduleInput = {
  date: string; // a stay's new check-in
  checkOutDate?: string; // stays only
  totalAmount?: number; // TODO(backend): stays only, left out when the price stays the same
  startTime: string; // a stay keeps its own
  durationMinutes?: number;
  tableLabels?: string[]; // left out: the tables the backend suggests
  reason?: string;
  notifyGuest: boolean;
  message?: string; // left out: the backend's default message
};

// Replaces any open proposal. The booking keeps its time until the guest accepts.
export function useProposeReschedule(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (input: RescheduleInput) => api.post(`/vendor/bookings/${id}/reschedule`, input),
    onSuccess: invalidate,
  });
}

// Confirmed bookings only: completed once it has started, no-show after the policy's grace period.
export function useMarkBooking(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (status: "COMPLETED" | "NO_SHOW") =>
      api.patch<BookingDetail>(`/vendor/bookings/${id}/status`, { status }),
    onSuccess: invalidate,
  });
}

// Requested or confirmed bookings. Tables are checked against the booking's time; null clears a field.
export type AllocationInput = {
  tableLabels?: string[];
  reservedSeats?: number | null;
  assignedArea?: string | null;
  kitchenNote?: string | null;
};

export function useUpdateAllocation(id: string) {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: (input: AllocationInput) => api.patch<BookingDetail>(`/vendor/bookings/${id}/allocation`, input),
    onSuccess: invalidate,
  });
}

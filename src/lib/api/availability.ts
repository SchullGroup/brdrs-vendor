"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import { api } from "./client";

// Shapes from BRDRS-BACKEND vendorAvailabilityService. Restaurants set slots and tables for a branch;
// hotels and tours set rooms or departures on each offering. Dates are "YYYY-MM-DD", times "HH:mm".

export type DateBlock = {
  id: string;
  branchId: string;
  offeringId: string | null; // set when only one offering is blocked
  fromDate: string;
  toDate: string;
  startTime: string | null; // both null = the whole day
  endTime: string | null;
  scope: string; // "All slots" or "12:00–16:30"
  reason: string | null;
};

export type SlotCapacity = { time: string; capacity: number; booked: number; available: number; blocked: boolean };

export type TableType = { id: string; name: string; tableCount: number; seatsEach: number; totalSeats: number };

type AvailabilityBase = {
  branchId: string;
  branchName: string;
  date: string;
  blocks: DateBlock[]; // ended blocks included, earliest first
};

export type RestaurantAvailability = AvailabilityBase & {
  type: "RESTAURANT";
  settings: {
    guestsPerSlot: number;
    reservationDurationMinutes: number;
    lunchSlots: string[];
    dinnerSlots: string[];
  };
  tableTypes: TableType[]; // smallest first
  day: { date: string; label: string; slots: SlotCapacity[] }; // confirmed bookings only
  note: string;
};

// The room types and tour packages at the branch (and those at every branch). These numbers are the
// offerings' own: rooms available is a room type's capacity, guests per slot a package's.
export type RoomInventory = {
  offeringId: string;
  name: string;
  roomsAvailable: number | null;
  maxGuests: number | null;
  // The night starting on `day`: rooms held by confirmed stays, and those left.
  booked: number;
  available: number;
  blocked: boolean;
};
export type PackageInventory = { offeringId: string; name: string; guestsPerSlot: number | null; departureTimes: string[] };
export type HotelAvailability = AvailabilityBase & {
  type: "HOTEL";
  day: { date: string; label: string }; // today unless a date is asked for
  rooms: RoomInventory[];
};
export type TourAvailability = AvailabilityBase & { type: "TOUR"; packages: PackageInventory[] };

const getAvailability = (branchId: string | undefined, date?: string) =>
  api.get<RestaurantAvailability>("/vendor/availability", { query: { branchId, type: "RESTAURANT", date } });

// Settings, tables and blocks for the branch.
export function useAvailability(branchId: string | undefined, on = true) {
  return useQuery({
    queryKey: ["availability", branchId],
    queryFn: () => getAvailability(branchId),
    enabled: on,
  });
}

// Confirmed capacity per slot on one day.
export function useDayCapacity(branchId: string | undefined, date: string) {
  return useQuery({
    queryKey: ["availability", branchId, "day", date],
    queryFn: () => getAvailability(branchId, date),
    select: (data) => data.day,
    placeholderData: keepPreviousData,
  });
}

// Rooms booked and free per room type on one night.
export function useRoomNight(branchId: string | undefined, date: string) {
  return useQuery({
    queryKey: ["availability", branchId, "HOTEL", date],
    queryFn: () =>
      api.get<HotelAvailability>("/vendor/availability", { query: { branchId, type: "HOTEL", date } }),
    select: (data) => data.rooms,
    placeholderData: keepPreviousData,
  });
}

// The demo's: how much of each listing is booked on each day, keyed by listing, then "YYYY-MM-DD".
// Connected, each listing's calendar says (useListingDays in calendar.ts).
export function useBookedDays() {
  return useQuery({ queryKey: ["availability", "booked"], queryFn: () => api.get<Record<string, Record<string, number>>>("/vendor/listings/booked"), enabled: !LIVE });
}

// Dates the business has closed, for the connected Availability page.
export function useDateBlocks(branchId: string | undefined) {
  return useQuery({
    queryKey: ["availability", branchId, "blocks"],
    queryFn: () => api.get<{ blocks: DateBlock[] }>("/vendor/availability/blocks", { query: { branchId } }),
    select: (data) => data.blocks,
    enabled: LIVE,
  });
}

// Capacity and blocks also feed the booking decision and reschedule checks.
function useInvalidateAvailability() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["availability"] }),
      queryClient.invalidateQueries({ queryKey: ["bookings"] }),
    ]);
}

export type AvailabilityInput = {
  guestsPerSlot: number;
  reservationDurationMinutes: number;
  lunchSlots: string[];
  dinnerSlots: string[];
};

// id left out: a new table type. Types left out of the list are deleted.
export type TableTypeInput = { id?: string; name: string; tableCount: number; seatsEach: number };

// Saves the settings, then the table inventory when it was edited.
export function useSaveAvailability(branchId: string | undefined) {
  const invalidate = useInvalidateAvailability();
  return useMutation({
    mutationFn: async ({ settings, tableTypes }: { settings: AvailabilityInput; tableTypes: TableTypeInput[] | null }) => {
      await api.put("/vendor/availability", { type: "RESTAURANT", branchId, ...settings });
      if (tableTypes) await api.put("/vendor/availability/tables", { branchId, tableTypes });
    },
    // Settled, not success: the settings may have saved even if the tables didn't.
    onSettled: invalidate,
  });
}

export function useInventory<T extends "HOTEL" | "TOUR">(type: T, branchId: string | undefined) {
  return useQuery({
    queryKey: ["availability", branchId, type],
    queryFn: () =>
      api.get<T extends "HOTEL" ? HotelAvailability : TourAvailability>("/vendor/availability", {
        query: { branchId, type },
      }),
  });
}

export type InventoryInput =
  | { type: "HOTEL"; rooms: { offeringId: string; roomsAvailable: number; maxGuests: number }[] }
  | { type: "TOUR"; packages: { offeringId: string; guestsPerSlot: number; departureTimes: string[] }[] };

// Changes the offerings themselves, so Products & pricing shows the new numbers too.
export function useSaveInventory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InventoryInput) => api.put("/vendor/availability", input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["availability"] }),
        queryClient.invalidateQueries({ queryKey: ["offerings"] }),
        queryClient.invalidateQueries({ queryKey: ["offering"] }),
      ]),
  });
}

export type BlockInput = { fromDate: string; toDate: string; reason?: string };

// Existing bookings in the period aren't cancelled; the answer says how many there are.
export function useAddDateBlock(branchId: string | undefined) {
  const invalidate = useInvalidateAvailability();
  return useMutation({
    mutationFn: (input: BlockInput) =>
      api.post<{ id: string; affectedBookings: number; warning: string | null }>("/vendor/availability/blocks", {
        branchId,
        ...input,
      }),
    onSuccess: invalidate,
  });
}

export function useRemoveDateBlock() {
  const invalidate = useInvalidateAvailability();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/vendor/availability/blocks/${id}`),
    onSuccess: invalidate,
  });
}

export type AvailabilityCheck = {
  available: boolean;
  closed: boolean;
  seatsAvailable: number;
  suggestedTables: string[];
  headline: string; // "T4 + T5 available", "Not enough capacity"
  message: string;
};

// null: nothing to check yet.
export function useAvailabilityCheck(params: { branchId: string; date: string; time: string; guests: number } | null) {
  return useQuery({
    queryKey: ["availability", params?.branchId, "check", params],
    queryFn: () => api.get<AvailabilityCheck>("/vendor/availability/check", { query: params ?? {} }),
    enabled: params !== null,
    staleTime: 0,
  });
}

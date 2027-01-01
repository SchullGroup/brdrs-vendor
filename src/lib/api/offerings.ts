"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Day } from "./listing";
import type { VendorMe } from "./me";

// Shapes from BRDRS-BACKEND vendorListingService (offeringView). Restaurants sell menu items,
// hotels room types and tour operators tour packages; each kind has its own price unit and details.

export type OfferingKind = "MENU_ITEM" | "ROOM_TYPE" | "TOUR_PACKAGE";
export type OfferingStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";
export type MenuPriceUnit = "PER_PORTION" | "PER_GUEST";

// What the vendor sells follows its type (/vendor/me → vendor.type).
export const offeringKindFor: Record<VendorMe["vendor"]["type"], OfferingKind> = {
  RESTAURANT: "MENU_ITEM",
  HOTEL: "ROOM_TYPE",
  TOUR: "TOUR_PACKAGE",
  SHOP: "MENU_ITEM",
  TRANSPORT: "TOUR_PACKAGE",
  EVENTS: "TOUR_PACKAGE",
};

export type MenuDetails = { allergens?: string; vegetarian?: boolean; glutenFree?: boolean; spicy?: boolean };
export type RoomDetails = { bedType?: string; checkInTime?: string; checkOutTime?: string }; // times "HH:mm"
export type TourDetails = { durationHours?: number; departureTimes?: string[]; meetingPoint?: string; includes?: string };

export type Offering = {
  id: string;
  kind: OfferingKind;
  branchId: string | null; // null: available at every branch
  name: string;
  category: string | null; // free text; menu items only
  description: string | null;
  price: number;
  currency: string;
  priceUnit: MenuPriceUnit | "PER_NIGHT" | "PER_PERSON";
  imageUrl: string | null;
  // Menu items: portions per day, or guests per slot when priced per guest.
  // Room types: rooms available. Tour packages: guests per departure.
  capacity: number | null;
  maxGuests: number | null; // room types: guests per room
  availableDays: Day[];
  allowPreOrder: boolean;
  showOnPublic: boolean;
  status: OfferingStatus; // only ACTIVE offerings count towards publishing a branch
  details: MenuDetails & RoomDetails & TourDetails;
};

type OfferingBaseInput = {
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  capacity: number;
  showOnPublic: boolean;
  status: "ACTIVE" | "DRAFT";
  branchId: string | null;
};

export type OfferingInput =
  | (OfferingBaseInput & {
      kind: "MENU_ITEM";
      category: string | null;
      priceUnit: MenuPriceUnit;
      availableDays: Day[];
      allowPreOrder: boolean;
      details: Required<MenuDetails>;
    })
  | (OfferingBaseInput & { kind: "ROOM_TYPE"; priceUnit: "PER_NIGHT"; maxGuests: number; details: RoomDetails })
  | (OfferingBaseInput & {
      kind: "TOUR_PACKAGE";
      priceUnit: "PER_PERSON";
      availableDays: Day[];
      details: TourDetails;
    });

// The branch's offerings of one kind plus those available at every branch. Archived ones are left out.
export function useOfferings(kind: OfferingKind, branchId: string | undefined) {
  return useQuery({
    queryKey: ["offerings", kind, branchId],
    queryFn: () => api.get<{ offerings: Offering[] }>("/vendor/offerings", { query: { kind, branchId } }),
    select: (data) => data.offerings,
  });
}

export function useOffering(id: string) {
  return useQuery({
    queryKey: ["offering", id],
    queryFn: () => api.get<Offering>(`/vendor/offerings/${id}`),
    enabled: id !== "",
  });
}

// Adds an offering, or edits the one with `id` (its kind can't change, so it isn't sent).
// Rooms available and tour departures also show on Availability.
export function useSaveOffering() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: OfferingInput }) => {
      if (!id) return api.post<Offering>("/vendor/offerings", input);
      const { kind: _kind, ...changes } = input;
      void _kind;
      return api.patch<Offering>(`/vendor/offerings/${id}`, changes);
    },
    onSuccess: (offering) => {
      queryClient.setQueryData(["offering", offering.id], offering);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["offerings"] }),
        queryClient.invalidateQueries({ queryKey: ["availability"] }),
      ]);
    },
  });
}

// Deletes the offering, or archives it when bookings use it so they keep their items.
export function useDeleteOffering() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ deleted: boolean; archived: boolean }>(`/vendor/offerings/${id}`),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: ["offering", id] });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["offerings"] }),
        queryClient.invalidateQueries({ queryKey: ["availability"] }),
      ]);
    },
  });
}

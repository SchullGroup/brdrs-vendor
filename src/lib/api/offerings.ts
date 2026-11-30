"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Day } from "./listing";

// Shapes from BRDRS-BACKEND vendorListingService (offeringView). Only menu items have a screen:
// room types and tour packages are shown as static examples.

export type OfferingStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";
export type MenuPriceUnit = "PER_PORTION" | "PER_GUEST";

export type Offering = {
  id: string;
  kind: "MENU_ITEM" | "ROOM_TYPE" | "TOUR_PACKAGE";
  branchId: string | null; // null: available at every branch
  name: string;
  category: string | null; // free text
  description: string | null;
  price: number;
  currency: string;
  priceUnit: MenuPriceUnit | "PER_NIGHT" | "PER_PERSON";
  imageUrl: string | null;
  capacity: number | null; // for menu items: portions per day, or guests per slot when priced per guest
  maxGuests: number | null;
  availableDays: Day[];
  allowPreOrder: boolean;
  showOnPublic: boolean;
  status: OfferingStatus; // only ACTIVE offerings count towards publishing a branch
  details: { allergens?: string; vegetarian?: boolean; glutenFree?: boolean; spicy?: boolean };
};

export type MenuItemInput = {
  name: string;
  category: string | null;
  description: string | null;
  price: number;
  priceUnit: MenuPriceUnit;
  imageUrl: string | null;
  capacity: number;
  availableDays: Day[];
  allowPreOrder: boolean;
  showOnPublic: boolean;
  status: "ACTIVE" | "DRAFT";
  branchId: string | null;
  details: { allergens: string; vegetarian: boolean; glutenFree: boolean; spicy: boolean };
};

// The branch's menu items plus those available at every branch. Archived ones are left out.
export function useMenuItems(branchId: string | undefined) {
  return useQuery({
    queryKey: ["offerings", branchId],
    queryFn: () =>
      api.get<{ offerings: Offering[] }>("/vendor/offerings", { query: { kind: "MENU_ITEM", branchId } }),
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

// Adds a menu item, or edits the one with `id`.
export function useSaveMenuItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: MenuItemInput }) =>
      id
        ? api.patch<Offering>(`/vendor/offerings/${id}`, input)
        : api.post<Offering>("/vendor/offerings", { kind: "MENU_ITEM", ...input }),
    onSuccess: (offering) => {
      queryClient.setQueryData(["offering", offering.id], offering);
      return queryClient.invalidateQueries({ queryKey: ["offerings"] });
    },
  });
}

import { useMe, type VendorMe } from "@/lib/api/me";

/* What each kind of business calls its bookings, spaces and things for sale.
   TODO(backend): /vendor/me knows three types. Transport and shops need their own, so they use TOUR's words today. */
export const businessWords = {
  HOTEL: { kind: "Place to stay", arrivals: "arrivals", arrival: "arrival", visit: "stay", space: "room", spaces: "rooms", offerings: "Rooms", group: "guests", missed: "never arrived", staffNote: "Note for your team" },
  RESTAURANT: { kind: "Restaurant", arrivals: "tables", arrival: "table", visit: "visit", space: "table", spaces: "tables", offerings: "Menu", group: "guests", missed: "never arrived", staffNote: "Note for the kitchen" },
  TOUR: { kind: "Trips and experiences", arrivals: "bookings", arrival: "booking", visit: "trip", space: "place", spaces: "places", offerings: "Trips", group: "guests", missed: "never turned up", staffNote: "Note for your crew" },
} as const satisfies Record<VendorMe["vendor"]["type"], Record<string, string>>;

export const useBusinessWords = () => businessWords[useMe().vendor.type];

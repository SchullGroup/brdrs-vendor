// MOCK: shared types and placeholder lists the screens still use. Every screen reads its data from
// the API (src/lib/api); nothing here is a store any more.

// MOCK: only Nigeria until BRDRS lists the countries it operates in.
export const countries = ["Nigeria"];

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const weekdays: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export type OpeningHours = { opensAt: string; closesAt: string }; // "11:00", 24-hour, Africa/Lagos

export type BranchStatus = "live" | "draft";

export type Amenity =
  | "step_free_access"
  | "accessible_restroom"
  | "high_chairs"
  | "outdoor_seating"
  | "wifi"
  | "parking";

export type DiscoveryTag =
  | "family_friendly"
  | "diaspora_owned"
  | "vegetarian_options"
  | "halal_options"
  | "local_cuisine"
  | "live_music";

export type Branch = {
  id: string;
  name: string;
  address: { street: string; city: string; country: string };
  coordinates: { lat: number; lng: number } | null;
  status: BranchStatus;
  hours: Record<Weekday, OpeningHours | null>; // null = closed that day
  capacityPerSlot: number; // guests
  managerId: string | null;
  verifiedOn: string | null; // ISO date BRDRS approved the documents
  amenities: Amenity[];
  tags: DiscoveryTag[];
};

// MOCK: placeholder lists until BRDRS lists the banks and wallets it pays out to.
export const banks = ["Access Bank", "First Bank", "GTBank", "Kuda", "UBA", "Wema Bank", "Zenith Bank"];
export const walletProviders = ["Moniepoint", "MTN MoMo", "OPay", "PalmPay"];

// MOCK: static examples of the Hotel and Tour setups screens 04 and 05 show. Display only:
// BRDRS has no hotel or tour vendor types yet (.scratch/listing-products/spec.md).
export const roomTypeExamples = [
  { name: "Standard double", nightlyRate: 85000, rooms: 8, adults: 2, details: "2 adults · Double bed · Check-in 14:00 / out 11:00." },
  { name: "Family suite", nightlyRate: 140000, rooms: 3, adults: 4, details: "4 adults · Two double beds · Check-in 14:00 / out 11:00." },
];
export const tourPackageExamples = [
  { name: "Lagos heritage walk", pricePerGuest: 25000, guestsPerSlot: 12, details: "2 hours · Departs 09:00 / 14:00 · Meet at Freedom Park. Includes a local guide." },
  { name: "Coastal day tour", pricePerGuest: 45000, guestsPerSlot: 8, details: "8 hours · Departs 08:00 · Hotel pickup in Lagos Island." },
];

// MOCK: Lagos only until BRDRS says which time zones vendors can pick.
export const timeZones = [{ id: "Africa/Lagos", label: "Africa/Lagos · WAT (UTC+1)" }];

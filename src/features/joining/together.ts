/* Sample bookings, earnings and payouts for every business this owner holds.
   TODO(backend): one endpoint per list that takes the owner, not one business. */

export interface AcrossBooking { ref: string; business: string; guest: string; what: string; when: string; amount: number; state: "Requested" | "Confirmed" | "Arriving today" }
export const BOOKINGS: AcrossBooking[] = [
  { ref: "SK-2198", business: "v-1", guest: "Chidi N.", what: "Garden room, 3 nights", when: "2026-12-28", amount: 742500, state: "Arriving today" },
  { ref: "SK-2199", business: "v-1", guest: "Grace M.", what: "Ocean room, 1 night", when: "2026-12-28", amount: 247500, state: "Arriving today" },
  { ref: "BT-0417", business: "v-2", guest: "Marcus T. and 5 friends", what: "Sunset cruise", when: "2026-12-28", amount: 270000, state: "Arriving today" },
  { ref: "MR-0088", business: "v-3", guest: "Ngozi A.", what: "Whole flat, 4 nights", when: "2026-12-29", amount: 560, state: "Requested" },
  { ref: "BT-0421", business: "v-2", guest: "Efua and Kwame", what: "Island day trip", when: "2026-12-30", amount: 120000, state: "Requested" },
  { ref: "SK-2204", business: "v-1", guest: "Ada O.", what: "Ocean room, 2 nights", when: "2027-01-08", amount: 495000, state: "Confirmed" },
  { ref: "MR-0091", business: "v-3", guest: "Lena W.", what: "Whole flat, 6 nights", when: "2027-01-10", amount: 840, state: "Confirmed" },
  { ref: "SK-2211", business: "v-1", guest: "Marcus T.", what: "Garden room, 4 nights", when: "2027-01-15", amount: 990000, state: "Confirmed" },
];

export const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** What each business earned, month by month, in its own currency. */
export const EARNED: Record<string, number[]> = {
  "v-1": [2140000, 2380000, 1960000, 2510000, 3120000, 5480000],
  "v-2": [640000, 710000, 520000, 690000, 980000, 1870000],
  "v-3": [2240, 2660, 1980, 2100, 2380, 3080],
};

export interface AcrossPayout { ref: string; business: string; amount: number; when: string; state: "Paid" | "Scheduled" | "Held" }
export const PAYOUTS: AcrossPayout[] = [
  { ref: "PO-0311", business: "v-1", amount: 1485000, when: "2027-01-04", state: "Scheduled" },
  { ref: "PO-0312", business: "v-2", amount: 390000, when: "2027-01-04", state: "Scheduled" },
  { ref: "PO-0313", business: "v-3", amount: 840, when: "2027-01-14", state: "Held" },
  { ref: "PO-0302", business: "v-1", amount: 2210000, when: "2026-12-21", state: "Paid" },
  { ref: "PO-0303", business: "v-2", amount: 610000, when: "2026-12-21", state: "Paid" },
  { ref: "PO-0304", business: "v-3", amount: 1120, when: "2026-12-18", state: "Paid" },
];

export const STATEMENTS = [{ id: "2026-11", name: "November 2026" }, { id: "2026-10", name: "October 2026" }, { id: "2026-09", name: "September 2026" }];

/* ---------- People ---------- */
export type Role = "none" | "front-desk" | "manager" | "owner";
export const ROLES: { id: Role; name: string; can: string }[] = [
  { id: "none", name: "No access", can: "" },
  { id: "front-desk", name: "Front desk", can: "Sees bookings and guests. Can check people in." },
  { id: "manager", name: "Manager", can: "Runs bookings, listings and messages. Sees earnings." },
  { id: "owner", name: "Owner", can: "Everything, including payouts, people and closing the business." },
];
export interface Person { id: string; name: string; email: string; you?: boolean; invited?: boolean; roles: Record<string, Role> }
export const PEOPLE: Person[] = [
  { id: "p-1", name: "Tomi Bello", email: "tomi@example.com", you: true, roles: { "v-1": "owner", "v-2": "owner", "v-3": "owner", "v-4": "owner" } },
  { id: "p-2", name: "Sade Cole", email: "sade@example.com", roles: { "v-1": "manager", "v-2": "manager" } },
  { id: "p-3", name: "Kojo Mensah", email: "kojo@example.com", roles: { "v-4": "manager" } },
  { id: "p-4", name: "Ruth Adeyemi", email: "ruth@example.com", roles: { "v-1": "front-desk" } },
];

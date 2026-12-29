/* Who can open which of an owner's businesses. TODO(backend): one list of people for the owner, not one for each business. */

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

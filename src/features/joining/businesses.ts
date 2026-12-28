"use client";
import { photoOf, type TypeId } from "./data";
import { persisted } from "./persist";

/** Where a business stands with BRDRS. Each one has its own page at /status. */
export type Standing =
  | "live" | "under-review" | "resent" | "action-needed" | "approved" | "not-approved" | "appeal-sent" | "appeal-approved" | "appeal-declined"
  | "paused" | "paused-sent" | "reinstated" | "payout-rejected" | "payout-checking" | "partner-more";
export interface Business {
  id: string; name: string; type: TypeId; country: string; city: string; img: string; standing: Standing;
  /** How it is paid, in the owner's words: "Sample Bank account ending 4821". */
  paid: string; sent?: string; /** Added by this person here, so it is safe to show beside their real businesses. */ added?: boolean;
  /** Being handed to someone who hasn't answered yet. */ moving?: { name: string; email: string };
}

/** TODO(backend): every business this owner holds, with its own review, payouts and documents. */
export const SAMPLES: Business[] = [
  { id: "v-1", name: "Hotel Marbella", type: "hotel", country: "NG", city: "Lagos", img: "/media/palm-pool.jpg", standing: "live", paid: "Sample Bank account ending 4821" },
  { id: "v-2", name: "Marbella Boat Trips", type: "tour", country: "NG", city: "Lagos", img: "/media/coconuts.jpg", standing: "live", paid: "Sample Bank account ending 4821" },
  { id: "v-3", name: "Marbella Rooms", type: "short-let", country: "GB", city: "London", img: "/media/traveller.jpg", standing: "live", paid: "Payment partner, account ending 7730" },
  { id: "v-4", name: "Marbella Kitchen", type: "restaurant", country: "GH", city: "Accra", img: "/media/skewers.jpg", standing: "under-review", paid: "Mobile money ending 0917", sent: "2026-12-27" },
];

const store = persisted<{ list: Business[] }>("brdrs-businesses-1", { list: SAMPLES });
export const useBusinesses = () => store.use().list;
export const findBusiness = (list: Business[], id: string | null | undefined) => list.find((b) => b.id === id);
const today = () => new Date().toISOString().slice(0, 10);
export const setStanding = (id: string, standing: Standing) => store.set({ list: store.get().list.map((b) => (b.id === id ? { ...b, standing, sent: standing === "resent" ? today() : b.sent } : b)) });
export const setMoving = (id: string, moving: Business["moving"]) => store.set({ list: store.get().list.map((b) => (b.id === id ? { ...b, moving } : b)) });
export const dropBusiness = (id: string) => store.set({ list: store.get().list.filter((b) => b.id !== id) });
export function addBusiness(b: Pick<Business, "name" | "type" | "country" | "city" | "paid">): string {
  const id = `new-${Date.now()}`;
  store.set({ list: [...store.get().list, { ...b, id, img: photoOf(b.type, b.country), standing: "under-review", sent: today(), added: true }] });
  return id;
}

export type Look = { label: string; tone: "good" | "warn" | "bad" | "info" };
export const LOOK: Record<Standing, Look> = {
  live: { label: "Live", tone: "good" }, approved: { label: "Live", tone: "good" }, "appeal-approved": { label: "Live", tone: "good" }, reinstated: { label: "Live", tone: "good" },
  "under-review": { label: "Under review", tone: "info" }, resent: { label: "Under review", tone: "info" }, "appeal-sent": { label: "Appeal sent", tone: "info" }, "payout-checking": { label: "Checking payouts", tone: "info" },
  "action-needed": { label: "Action needed", tone: "warn" }, "partner-more": { label: "Action needed", tone: "warn" },
  "not-approved": { label: "Not approved", tone: "bad" }, "appeal-declined": { label: "Not approved", tone: "bad" }, paused: { label: "Paused", tone: "bad" }, "paused-sent": { label: "Paused", tone: "bad" }, "payout-rejected": { label: "Payouts stopped", tone: "bad" },
};
/** Live to guests, whatever else needs sorting. */
export const isOpen = (s: Standing) => LOOK[s].label === "Live" || s === "payout-rejected" || s === "payout-checking" || s === "partner-more";

"use client";
import { useMemo } from "react";
import { TODAY } from "@/features/selling/lib";
import { useBusinessRows, type BusinessRow } from "@/lib/api/businesses";
import { LIVE } from "@/lib/live";
import { countryOf, photoOf, typeOf, type TypeId } from "./data";
import { persisted } from "./persist";

/** Where a business stands with BRDRS. Each one has its own page at /status. */
export type Standing =
  | "live" | "under-review" | "resent" | "action-needed" | "approved" | "not-approved" | "appeal-sent" | "appeal-approved" | "appeal-declined"
  | "paused" | "paused-sent" | "reinstated" | "payout-rejected" | "payout-checking" | "partner-more"
  /** Another business they started adding and haven't sent. */ | "draft";
export interface Business {
  id: string; name: string; type: TypeId; country: string; city: string; img: string; standing: Standing;
  /** How it is paid, in the owner's words: "Sample Bank account ending 4821". */
  paid: string; sent?: string; /** Added by this person here, so it is safe to show beside their real businesses. */ added?: boolean;
  /** Being handed to someone who hasn't answered yet. */ moving?: { id?: string; name: string; email: string };
  /** What this person is there, the owner's own break, why BRDRS paused it, and the application it came from. Connected only. */
  role?: BusinessRow["role"]; off?: BusinessRow["break"]; why?: string; application?: string;
}

/** The demo's businesses. */
export const SAMPLES: Business[] = [
  { id: "v-1", name: "Hotel Marbella", type: "hotel", country: "NG", city: "Lagos", img: "/media/palm-pool.jpg", standing: "live", paid: "Sample Bank account ending 0000" },
  { id: "v-2", name: "Marbella Boat Trips", type: "tour", country: "NG", city: "Lagos", img: "/media/coconuts.jpg", standing: "live", paid: "Sample Bank account ending 4821" },
  { id: "v-3", name: "Marbella Rooms", type: "short-let", country: "GB", city: "London", img: "/media/traveller.jpg", standing: "live", paid: "Payment partner, account ending 7730" },
  { id: "v-4", name: "Marbella Kitchen", type: "restaurant", country: "GH", city: "Accra", img: "/media/skewers.jpg", standing: "under-review", paid: "Mobile money ending 0917", sent: "2026-12-27" },
];

const store = persisted<{ list: Business[] }>("brdrs-businesses-1", { list: SAMPLES });
const fromRow = (r: BusinessRow): Business => { const type = typeOf(r.type ?? "").id, country = r.country ?? ""; return { id: r.id, name: r.name, type, country, city: r.city ?? "", img: r.img ?? photoOf(type, country), standing: r.standing, paid: r.paid ?? "", moving: r.moving ?? undefined, role: r.role, off: r.break, why: r.pauseReason ?? undefined, application: r.applicationId ?? undefined }; };
const NONE: Business[] = [], fromRows = (data: { businesses: BusinessRow[] }) => data.businesses.map(fromRow);
/** Every business this person can open and, for an owner, the ones still being looked at. Empty until it has loaded: ask `useBusinessRows` whether it has. */
export const useBusinesses: () => Business[] = LIVE ? () => { const { data } = useBusinessRows(); return useMemo(() => (data ? fromRows(data) : NONE), [data]); } : () => store.use().list;
/** Not a business on BRDRS yet, so there is nothing in the portal to open. */
export const isApplication = (b: Business) => b.application === b.id;
/** An owner of something on BRDRS. Having applied isn't enough to add a business or manage people. */
export const ownsOne = (list: Business[]) => list.some((b) => b.role === "OWNER" && !isApplication(b));
/** "Lagos, Nigeria", or as much of it as we know. */
export const placeOf = (b: Pick<Business, "city" | "country">) => [b.city, b.country && countryOf(b.country).name].filter(Boolean).join(", ");
export const findBusiness = (list: Business[], id: string | null | undefined) => list.find((b) => b.id === id);
export const setStanding = (id: string, standing: Standing) => store.set({ list: store.get().list.map((b) => (b.id === id ? { ...b, standing, sent: standing === "resent" ? TODAY : b.sent } : b)) });
export const setMoving = (id: string, moving: Business["moving"]) => store.set({ list: store.get().list.map((b) => (b.id === id ? { ...b, moving } : b)) });
export const dropBusiness = (id: string) => store.set({ list: store.get().list.filter((b) => b.id !== id) });
export function addBusiness(b: Pick<Business, "name" | "type" | "country" | "city" | "paid">): string {
  const id = `new-${Date.now()}`;
  store.set({ list: [...store.get().list, { ...b, id, img: photoOf(b.type, b.country), standing: "under-review", sent: TODAY, added: true }] });
  return id;
}

export type Look = { label: string; tone: "good" | "warn" | "bad" | "info" };
export const LOOK: Record<Standing, Look> = {
  live: { label: LIVE ? "Open" : "Live", tone: "good" }, approved: { label: LIVE ? "Approved" : "Live", tone: "good" }, "appeal-approved": { label: LIVE ? "Approved" : "Live", tone: "good" }, reinstated: { label: LIVE ? "Open" : "Live", tone: "good" }, draft: { label: "Not finished", tone: "warn" },
  "under-review": { label: "Under review", tone: "info" }, resent: { label: "Under review", tone: "info" }, "appeal-sent": { label: "Appeal sent", tone: "info" }, "payout-checking": { label: "Checking payouts", tone: "info" },
  "action-needed": { label: "Action needed", tone: "warn" }, "partner-more": { label: "Action needed", tone: "warn" },
  "not-approved": { label: "Not approved", tone: "bad" }, "appeal-declined": { label: "Not approved", tone: "bad" }, paused: { label: "Paused", tone: "bad" }, "paused-sent": { label: "Paused", tone: "bad" }, "payout-rejected": { label: "Payouts stopped", tone: "bad" },
};
/** The owner's own break hides a business that BRDRS has no problem with. */
export const lookOf = (b: Business): Look => (b.off && LOOK[b.standing].tone === "good" ? { label: b.off.state === "closing" ? "Closing" : "On a break", tone: "warn" } : LOOK[b.standing]);
/** Live to guests, whatever else needs sorting. */
export const isOpen = (s: Standing) => LOOK[s].tone === "good" || s === "payout-rejected" || s === "payout-checking" || s === "partner-more";

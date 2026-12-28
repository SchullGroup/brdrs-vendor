"use client";
import { create } from "zustand";
import type { Kind } from "../listings/model";
import type { Pic } from "../photos";

export type RequestState = "waiting" | "accepted" | "declined" | "proposed" | "withdrawn";
export interface BookingRequest {
  ref: string; guest: string; from: string; kind: Kind; listing: string; pic: Pic;
  /** "the Lagoon room", "a table for 9", "12 tickets" */
  what: string; start: string; end?: string; time?: string; people: number;
  note: string; room: string; amount: number; asked: string; trips: number; state: RequestState; reason?: string; offer?: string;
  /** How many more places they want than are left. */ over?: number;
}
/* TODO(backend): GET /vendor/bookings?status=REQUESTED. People, dates and amounts are placeholders. */
const SAMPLE: BookingRequest[] = [
  { ref: "HM-2094", guest: "Kwame Osei", from: "London", kind: "stay", listing: "Hotel Marbella", pic: "palmPool", what: "a Lagoon room", start: "2027-01-15", end: "2027-01-18", people: 2, note: "It’s our tenth anniversary. We land at 2am, so could someone let us in late? A high floor would be lovely.", room: "3 of 8 Lagoon rooms are free on those nights.", amount: 1034000, asked: "2 hours ago", trips: 4, state: "waiting" },
  { ref: "HM-2097", guest: "Amara Bright", from: "Toronto", kind: "restaurant", listing: "Marbella Kitchen", pic: "supper", what: "a table for 9", start: "2026-12-31", time: "20:30", people: 9, note: "Two of us are vegetarian and one has a nut allergy. Is the long table free? We’ll bring a cake.", room: "The long table is free. Dinner is 60% booked.", amount: 180000, asked: "40 minutes ago", trips: 1, state: "waiting" },
  { ref: "HM-2099", guest: "Dele Hart", from: "Houston", kind: "experience", listing: "Roof Sessions", pic: "rooftopBar", what: "12 Sunset seats", start: "2027-01-08", time: "17:00", people: 12, note: "Birthday group. Can we sit together by the rail?", over: 2, room: "10 Sunset seats are left, so this is 2 more than you have.", amount: 540000, asked: "Yesterday", trips: 0, state: "waiting" },
];
interface State { requests: BookingRequest[]; reports: { ref: string; kind: string; on: string }[] }
const useStore = create<State>()(() => ({ requests: SAMPLE, reports: [] }));
export const useRequests = () => useStore((s) => s.requests);
export const useRequest = (ref: string | null) => useStore((s) => s.requests.find((r) => r.ref === ref));
export const answer = (ref: string, change: Partial<BookingRequest>) => useStore.setState((s) => ({ requests: s.requests.map((r) => (r.ref === ref ? { ...r, ...change } : r)) }));

/** Guests expected today, for marking a no-show. */
export const TODAY_ARRIVALS = [
  { ref: "HM-2088", guest: "Leah Marchand", what: "Classic room, 2 nights", due: "14:00", paid: 495000, policy: "Flexible" },
  { ref: "HM-2089", guest: "Tunde Cole", what: "Table for 4, lunch", due: "12:30", paid: 80000, policy: "Flexible" },
  { ref: "HM-2090", guest: "Priya Nair", what: "Corner suite, 3 nights", due: "15:00", paid: 1530000, policy: "Flexible" },
];

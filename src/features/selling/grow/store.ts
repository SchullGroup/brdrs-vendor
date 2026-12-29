"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { useMe } from "@/lib/api/me";
import type { Pic } from "../photos";

/* TODO(backend): promotions, rewards, paid visibility and marketing requests. Figures are placeholders. */
export type PromoKind = "early" | "last" | "season" | "quiet" | "long";
export const PROMOS: Record<PromoKind, { name: string; line: string; say: (n: number) => string }> = {
  early: { name: "Early bird", line: "For people who plan ahead", say: (n) => `Book ${n} or more days ahead` },
  last: { name: "Last minute", line: "Fill rooms, seats or tables that are still free", say: (n) => (n === 1 ? "Book the day before or on the day" : `Book within ${n} days of the visit`) },
  season: { name: "Carnival or Detty December", line: "A reason to choose you when everyone is in town", say: () => "Any visit" },
  quiet: { name: "Quiet months", line: "Bring people in when it’s slow", say: () => "Any visit" },
  long: { name: "Longer stays", line: "Turn a weekend into a week", say: (n) => `Stay ${n} nights or more` },
};
/** Everything here belongs to one business, by its id. */
interface Owned { vendor: string }
export interface Promo extends Owned { id: string; kind: PromoKind; name: string; listing: string; off: number; days: number; from: string; to: string; state: "running" | "scheduled" | "paused" | "ended"; /** The day someone ended it early. */ stopped?: string; bookings: number; earned: number }

export interface Boost extends Owned { id: string; listing: string; name: string; where: string; daily: number; from: string; to: string; spent: number; state: "checking" | "running" | "paused" | "ended" | "stopped"; pic: Pic; views: number; visits: number; bookings: number; earned: number }
export const PLACES = [{ id: "search", name: "Search in your city", note: "Near the top when people search for places like yours" }, { id: "detty", name: "Detty December pages", note: "In the Detty December guides and lists" }, { id: "carnival", name: "Carnival pages", note: "Beside road routes, bands and fêtes" }] as const;
export const BOOST_DAYS: Record<string, { days: string[]; paid: number[]; usual: number[] }> = {
  "B-21": { days: ["15 Dec", "16 Dec", "17 Dec", "18 Dec", "19 Dec", "20 Dec", "21 Dec", "22 Dec", "23 Dec", "24 Dec", "25 Dec", "26 Dec", "27 Dec"], paid: [82, 96, 104, 131, 168, 175, 149, 158, 190, 142, 96, 171, 204], usual: [61, 58, 66, 71, 90, 94, 73, 70, 81, 66, 52, 77, 86] },
  "B-17": { days: ["1 Nov", "2 Nov", "3 Nov", "4 Nov", "5 Nov", "6 Nov", "7 Nov", "8 Nov", "9 Nov", "10 Nov", "11 Nov", "12 Nov", "13 Nov", "14 Nov"], paid: [48, 51, 55, 60, 82, 96, 71, 52, 49, 54, 63, 88, 94, 77], usual: [40, 38, 41, 43, 58, 66, 52, 39, 37, 40, 44, 60, 67, 55] },
};

export type AskState = "sent" | "approved" | "declined" | "scheduled";
export interface Ask extends Owned { id: string; where: "email" | "social" | "insight"; title: string; listing: string; words: string; from: string; to: string; files: string[]; state: AskState; sent: string; answer?: string; goes?: string }
export const WHERE: Record<Ask["where"], { name: string; note: string }> = { email: { name: "Email to travellers", note: "A spot in a BRDRS newsletter" }, social: { name: "Social post", note: "On BRDRS social pages" }, insight: { name: "Story in Insight", note: "An article written with our editors" } };

export interface Rewards { on: boolean; kind: "money" | "extra"; off: number; extra: string; listings: string[] }
interface Own { promos: Promo[]; boosts: Boost[]; asks: Ask[]; rewards: Rewards; hidden: string[] }
interface State extends Omit<Own, "rewards"> { rewards: Record<string, Rewards> }
const NO_REWARDS: Rewards = { on: false, kind: "money", off: 10, extra: "", listings: [] };
const useStore = create<State>()(() => ({
  promos: [
    { id: "P-12", vendor: "v-1", kind: "early", name: "Early bird for spring", listing: "marbella", off: 12, days: 60, from: "2026-12-01", to: "2027-04-30", state: "running", bookings: 9, earned: 2904000 },
    { id: "P-14", vendor: "v-1", kind: "quiet", name: "Rainy season rooms", listing: "marbella", off: 20, days: 0, from: "2027-06-01", to: "2027-08-15", state: "scheduled", bookings: 0, earned: 0 },
    { id: "P-08", vendor: "v-1", kind: "last", name: "Table tonight", listing: "kitchen", off: 10, days: 1, from: "2026-10-01", to: "2026-11-30", state: "ended", bookings: 23, earned: 1311000 },
    { id: "P-21", vendor: "v-2", kind: "last", name: "Boats leaving soon", listing: "sunset", off: 10, days: 2, from: "2026-12-10", to: "2027-01-31", state: "running", bookings: 3, earned: 405000 },
  ],
  boosts: [
    { id: "B-22", vendor: "v-1", listing: "roof", name: "Roof Sessions", where: "Search in your city", daily: 6000, from: "2027-01-02", to: "2027-01-08", spent: 0, state: "checking", pic: "rooftopBar", views: 0, visits: 0, bookings: 0, earned: 0 },
    { id: "B-21", vendor: "v-1", listing: "marbella", name: "Hotel Marbella", where: "Detty December pages", daily: 15000, from: "2026-12-15", to: "2027-01-05", spent: 187000, state: "running", pic: "palmPool", views: 1866, visits: 241, bookings: 11, earned: 4730000 },
    { id: "B-17", vendor: "v-1", listing: "kitchen", name: "Marbella Kitchen", where: "Search in your city", daily: 8000, from: "2026-11-01", to: "2026-11-14", spent: 104000, state: "ended", pic: "skewers", views: 940, visits: 118, bookings: 14, earned: 812000 },
  ],
  asks: [
    { id: "MR-09", vendor: "v-1", where: "insight", title: "What suya masters eat on their day off", listing: "kitchen", words: "Our head chef grew up above a suya spot. She’d love to take a writer round three of her favourites.", from: "2027-01-18", to: "2027-02-12", files: ["chef-portrait.jpg", "grill.jpg"], state: "scheduled", sent: "2026-12-09", answer: "We love this. A writer will be in touch to pick an evening.", goes: "2027-02-04" },
    { id: "MR-11", vendor: "v-1", where: "social", title: "New rooftop sessions every second Friday", listing: "roof", words: "A short video of the first sunset session, with the DJ and the view.", from: "2027-01-05", to: "2027-01-08", files: ["sunset-clip.mp4"], state: "approved", sent: "2026-12-18", answer: "Yes to this one. We’re choosing the day now and will confirm it here." },
    { id: "MR-12", vendor: "v-1", where: "email", title: "Rooms for Lagos in April", listing: "marbella", words: "We’d like to be in the spring city breaks email.", from: "2027-03-01", to: "2027-03-20", files: [], state: "sent", sent: "2026-12-26" },
    { id: "MR-06", vendor: "v-1", where: "email", title: "20% off this weekend", listing: "marbella", words: "Can you email everyone about our weekend offer?", from: "2026-11-20", to: "2026-11-22", files: [], state: "declined", sent: "2026-11-18", answer: "We plan emails a few weeks ahead, so this was too soon for us. Try a promotion for short notice, or ask again with dates further out." },
  ],
  rewards: {},
  hidden: [],
}));
/** The open business's own promotions, boosts, requests and rewards. */
export function useGrow<T>(pick: (s: Own) => T) {
  const s = useStore(), vendor = useMe().vendor.id;
  const own = useMemo((): Own => ({ promos: s.promos.filter((p) => p.vendor === vendor), boosts: s.boosts.filter((b) => b.vendor === vendor), asks: s.asks.filter((a) => a.vendor === vendor), rewards: s.rewards[vendor] ?? NO_REWARDS, hidden: s.hidden }), [s, vendor]);
  return pick(own);
}
export const addPromo = (p: Promo) => useStore.setState((s) => ({ promos: [p, ...s.promos] }));
export const setPromo = (id: string, change: Partial<Promo>) => useStore.setState((s) => ({ promos: s.promos.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
export const addBoost = (b: Boost) => useStore.setState((s) => ({ boosts: [b, ...s.boosts] }));
export const setBoost = (id: string, change: Partial<Boost>) => useStore.setState((s) => ({ boosts: s.boosts.map((b) => (b.id === id ? { ...b, ...change } : b)) }));
export const addAsk = (a: Ask) => useStore.setState((s) => ({ asks: [a, ...s.asks] }));
export const setRewards = (vendor: string, change: Partial<Rewards>) => useStore.setState((s) => ({ rewards: { ...s.rewards, [vendor]: { ...(s.rewards[vendor] ?? NO_REWARDS), ...change } } }));
export const hideIdea = (id: string, hidden: boolean) => useStore.setState((s) => ({ hidden: hidden ? [...s.hidden, id] : s.hidden.filter((h) => h !== id) }));

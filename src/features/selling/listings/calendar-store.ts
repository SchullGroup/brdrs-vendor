"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { useAvailability, useBookedDays } from "@/lib/api/availability";
import { useBookings } from "@/lib/api/bookings";
import { useCurrentBranch } from "@/lib/api/me";
import { tidy, addDays, TODAY, uid, weekday } from "../lib";
import { fromPrice, isEvent, KINDS, type Listing } from "./model";

export interface Feed { id: string; from: string; link: string; state: "on" | "checking" | "failed"; checked: string }
export interface Clash { id: string; room: string; from: string; to: string; ref: string; /** Its id in the bookings API. */ booking: string; guest: string; other: string }
/** What the vendor has changed on single days. */
export interface DayEdit { /** Opened on a day it doesn't usually run. */ open?: boolean; /** Closed for everything the business sells, in Availability. */ shared?: boolean; /** Booked so far, from the bookings API. */ booked?: number; closed?: string; price?: number; left?: number }
interface State { feeds: Record<string, Feed[]>; clashes: Record<string, Clash[]>; days: Record<string, Record<string, DayEdit>> }

/* TODO(backend): calendar links, clashes and day changes. Guests and dates are placeholders. */
const useStore = create<State>()(() => ({
  feeds: { marbella: [{ id: "f1", from: "Airbnb", link: "https://example.com/calendar/one.ics", state: "on", checked: "today at 08:10" }, { id: "f2", from: "Booking.com", link: "https://example.com/calendar/two.ics", state: "failed", checked: "Sat 26 Dec at 21:40" }] },
  clashes: { marbella: [{ id: "c1", room: "Corner suite", from: "2027-01-09", to: "2027-01-11", ref: "HM-2091", booking: "bk-2091", guest: "Simone A.", other: "Airbnb" }] },
  days: {},
}));
const NO_FEEDS: Feed[] = [], NO_CLASH: Clash[] = [], NO_DAYS: Record<string, DayEdit> = {};
export const useFeeds = (id: string) => useStore((s) => s.feeds[id] ?? NO_FEEDS);
/** Nights booked twice. One whose BRDRS booking has since been cancelled is already sorted. */
export function useClashes(id: string) {
  const all = useStore((s) => s.clashes[id] ?? NO_CLASH), bookings = useBookings(all.map((c) => c.booking));
  return all.filter((_, i) => bookings[i]?.status !== "CANCELLED");
}
/** Single days changed on this listing, on top of dates closed for the whole business in Availability. */
export function useDayEdits(id: string) {
  const own = useStore((s) => s.days[id] ?? NO_DAYS), blocks = useAvailability(useCurrentBranch()?.id).data?.blocks, booked = useBookedDays().data?.[id];
  return useMemo(() => {
    const days: Record<string, DayEdit> = {};
    for (const b of blocks ?? []) if (!b.startTime && !b.offeringId && b.toDate >= TODAY) for (let d = b.fromDate; d <= b.toDate; d = addDays(d, 1)) days[d] = { closed: b.reason || "Closed", shared: true };
    const all: Record<string, DayEdit> = { ...own, ...days };
    for (const d in booked) all[d] = { ...all[d], booked: booked[d] };
    return all;
  }, [own, blocks, booked]);
}

const putFeeds = (id: string, change: (feeds: Feed[]) => Feed[]) => useStore.setState((s) => ({ feeds: { ...s.feeds, [id]: change(s.feeds[id] ?? []) } }));
/** Reads a calendar link. TODO(backend): the server fetches it; here a link with "broken" in it fails, so the ending can be seen. */
export function checkFeed(id: string, feed: string, link?: string) {
  putFeeds(id, (all) => all.map((f) => (f.id === feed ? { ...f, link: link ?? f.link, state: "checking" } : f)));
  setTimeout(() => putFeeds(id, (all) => all.map((f) => (f.id === feed ? { ...f, state: /broken/i.test(f.link) ? "failed" : "on", checked: "just now" } : f))), 1200);
}
export function addFeed(id: string, from: string, link: string) {
  const feed = uid();
  putFeeds(id, (all) => [...all, { id: feed, from, link, state: "checking", checked: "just now" }]);
  checkFeed(id, feed);
}
export const removeFeed = (id: string, feed: string) => putFeeds(id, (all) => all.filter((f) => f.id !== feed));
export const clearClash = (id: string, clash: string) => useStore.setState((s) => ({ clashes: { ...s.clashes, [id]: (s.clashes[id] ?? []).filter((c) => c.id !== clash) } }));

/** Changes a run of days, and hands back a way to put them exactly as they were. */
export function editDays(id: string, from: string, to: string, change: DayEdit) {
  const before = useStore.getState().days[id];
  useStore.setState((s) => {
    const days = { ...s.days[id] };
    for (let d = from; d <= to; d = addDays(d, 1)) days[d] = { ...days[d], ...change };
    return { days: { ...s.days, [id]: days } };
  });
  return () => useStore.setState((s) => ({ days: { ...s.days, [id]: before ?? {} } }));
}

/* ---------- One day, worked out from the listing's own rules ---------- */
export interface Day { iso: string; past: boolean; open: boolean; why: string; total: number; booked: number; price: number; season: string; changed: boolean }
/** A steady made-up number for each day, so the sample calendar doesn't change on every visit. */
const steady = (seed: string) => { let h = 7; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
export const unitsOf = (l: Listing) => ({
  stay: l.rooms.reduce((n, r) => n + r.count, 0), experience: isEvent(l) ? l.prices.reduce((n, p) => n + p.count, 0) : l.capacity * Math.max(1, l.times.length),
  restaurant: l.tables.reduce((n, t) => n + t.count, 0) * Math.max(1, l.sittings.length), shop: 0, transport: l.vehicles.reduce((n, v) => n + v.count, 0),
}[l.kind]);

export function dayOf(l: Listing, iso: string, edits: Record<string, DayEdit>): Day {
  const edit = edits[iso] ?? {}, base = fromPrice(l) ?? 0, wd = weekday(iso), season = l.seasons.find((s) => s.on && iso >= s.from && iso <= s.to);
  const usual = l.kind !== "experience" ? true : isEvent(l) ? iso === l.date : l.days.includes(wd), runs = usual || !!edit.open;
  const total = edit.left ?? unitsOf(l), past = iso < TODAY, soon = Math.max(0, 1 - (Date.parse(iso) - Date.parse(TODAY)) / 864e5 / 70);
  const booked = past || edit.closed || !usual ? 0 : Math.min(total, edit.booked ?? Math.round(total * Math.min(1, steady(l.id + iso) * 0.6 + (wd >= 4 ? 0.35 : 0.1)) * soon));
  const change = season ? season.change : wd === 4 || wd === 5 ? l.weekend : 0;
  return {
    iso, past, open: !past && runs && !edit.closed, why: edit.closed ?? (runs ? "" : "Not running"), total, booked, season: season?.name ?? "",
    price: edit.price ?? tidy(base * (1 + change / 100)), changed: edit.price !== undefined || edit.left !== undefined,
  };
}
export const unit = (l: Listing, n: number) => KINDS[l.kind].unit[n === 1 ? 0 : 1];

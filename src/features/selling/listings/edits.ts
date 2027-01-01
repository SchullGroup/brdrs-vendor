import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "@/kit/toast";
import { ApiError, errorMessage, hasCode } from "@/lib/api/client";
import { keepListing, listingKeys, useWholeListing, wholeListing, type WholeListing } from "@/lib/api/listings";
import { asListing, jobsFor, keyFor, type Job } from "./convert";
import { LIVE } from "@/lib/live";
import type { Listing } from "./model";

/* Saving as people type. What they typed sits on top of BRDRS's last answer until it's saved, so a slow or failed save never
   takes it away, and it's kept in this browser in case the page closes first. */

type Key = keyof Listing;
type Loose = Partial<Record<Key, unknown>>;
interface Edit {
  change: Loose;
  /** What each part said before, so a list two people changed can be put together. */
  was: Loose;
  /** Parts BRDRS said no to, and why. They wait for the next change. */
  refused: Partial<Record<Key, string>>;
  busy: boolean;
  /** Couldn't get through. It tries again by itself. */
  failed: boolean;
  /** Changed somewhere else while it's open here. */
  shared: boolean;
}
const NONE: Edit = { change: {}, was: {}, refused: {}, busy: false, failed: false, shared: false };
/** Not left behind in a browser other people may use. */
const PRIVATE: Key[] = ["taxId", "taxName", "invoiceEmail"];
const useEdits = create<Record<string, Edit>>()(persist((): Record<string, Edit> => ({}), {
  name: "brdrs-vendor-unsaved",
  partialize: (s) => Object.fromEntries(Object.entries(s).map(([id, e]) => [id, { ...NONE, change: without(e.change, PRIVATE), was: without(e.was, PRIVATE) }] as const).filter(([, e]) => Object.keys(e.change).length)),
}));
const edits = (id: string) => useEdits.getState()[id] ?? NONE;
const put = (id: string, change: Partial<Edit>) => useEdits.setState((s) => ({ [id]: { ...(s[id] ?? NONE), ...change } }));
function without(from: Loose, keys: Key[]) { return Object.fromEntries(Object.entries(from).filter(([k]) => !keys.includes(k as Key))) as Loose; }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** BRDRS takes the spaces off the ends, which isn't a change worth sending. */
const trimmed = (v: unknown): unknown => (typeof v === "string" ? v.trim() : Array.isArray(v) ? v.map(trimmed) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trimmed(x)])) : v);

/** Things people add to and take from. The pin on the map is two numbers, but it's one thing. */
const isList = (k: string, v: unknown): v is unknown[] => Array.isArray(v) && k !== "at";
/* A room added here has a made-up id until BRDRS gives it one. */
const became = new Map<string, string>();
const idNow = (id: string): string => (became.has(id) ? idNow(became.get(id)!) : id);
const idOf = (x: unknown) => (x && typeof x === "object" ? idNow((x as { id: string }).id) : x);
/** The list with today's ids, and nothing in it twice. */
const tidied = (list: unknown[]) => [...new Map(list.map((x) => [idOf(x), x && typeof x === "object" ? { ...x, id: idOf(x) } : x])).values()];
/** This person's list with what somebody else added, changed or removed since they opened it. */
function together(was: unknown[], theirs: unknown[], mine: unknown[]) {
  const before = new Map(was.map((x) => [idOf(x), x])), they = new Map(theirs.map((x) => [idOf(x), x])), here = new Set(mine.map(idOf));
  const untouched = (x: unknown) => before.has(idOf(x)) && same(before.get(idOf(x)), x);
  return [...mine.filter((x) => !untouched(x) || they.has(idOf(x))).map((x) => (untouched(x) ? they.get(idOf(x)) : x)), ...theirs.filter((x) => !before.has(idOf(x)) && !here.has(idOf(x)))];
}

const cached = (client: QueryClient, id: string) => client.getQueryData<WholeListing>(listingKeys.one(id));
const loose = (w: WholeListing) => asListing(w) as unknown as Loose;

function unsaved(client: QueryClient, id: string) {
  const w = cached(client, id), e = edits(id), base = w && loose(w);
  return (Object.keys(e.change) as Key[]).filter((k) => !(k in e.refused) && !(base && same(trimmed(e.change[k]), base[k])));
}

/** What's typed here, on top of what's saved. */
export function withEdits(l: Listing, e: Edit | undefined): Listing {
  if (!e || !Object.keys(e.change).length) return l;
  const { photos, ...rest } = e.change as Partial<Listing>, all = new Map(l.photos.map((p) => [p.id, p]));
  const changed = Object.entries(e.change).some(([k, v]) => k !== "step" && k !== "seen" && !same(trimmed(v), l[k as Key]));
  return {
    ...l, ...rest,
    ...(photos && { photos: [...photos.flatMap((p) => all.get(p.id) ?? []), ...l.photos.filter((p) => !photos.some((x) => x.id === p.id))] }),
    ...(rest.sub !== undefined && { event: rest.sub === "Event" }),
    ...(l.facts && changed && { facts: { ...l.facts, problems: undefined, quality: undefined, from: undefined } }),
  };
}
export const useEditsOf = (id: string | null) => useEdits((s) => (id ? s[id] : undefined));

/* ---------- Sending ---------- */
const timers = new Map<string, ReturnType<typeof setTimeout>>(), running = new Map<string, Promise<void>>(), open = new Set<string>();
/** Prices being typed. They wait until the box is left, because on a live listing "25" of "250,000" would go on sale. */
const held = new Set<string>();
/** One thing at a time for each listing, so an older answer never lands on top of a newer one. */
export async function inTurn<T>(id: string, job: () => Promise<T>): Promise<T> {
  while (running.has(id)) await running.get(id);
  const turn = job();
  running.set(id, turn.then(() => {}, () => {}).finally(() => running.delete(id)));
  return turn;
}

/** Changes part of a listing. It shows at once and is saved a moment after the last one. `later` leaves it until `saveNow`. */
export function editListing(client: QueryClient, id: string, change: Partial<Listing>, later = false) {
  const w = cached(client, id);
  if (!w) return;
  const e = edits(id), base = loose(w), was = { ...e.was };
  const next = Object.fromEntries(Object.entries(change).map(([k, v]) => [k, isList(k, v) ? tidied(v) : v])) as Loose;
  for (const k of Object.keys(next) as Key[]) if (!(k in e.change)) was[k] = base[k];
  put(id, { change: { ...e.change, ...next }, was, refused: {} });
  clearTimeout(timers.get(id));
  if (later) held.add(id);
  else if (!held.has(id)) timers.set(id, setTimeout(() => void saveNow(client, id), 800));
}

/** Saves everything typed so far. True when nothing is left over. */
export async function saveNow(client: QueryClient, id: string): Promise<boolean> {
  clearTimeout(timers.get(id));
  held.delete(id);
  const went = await inTurn(id, () => send(client, id));
  // Whatever was typed while that was going out goes next.
  if (went && unsaved(client, id).length) return saveNow(client, id);
  return went && !Object.keys(edits(id).refused).length;
}
/** Sends what was typed before the page last closed, but not over something changed since. */
export function pickUp(client: QueryClient, id: string) {
  const w = cached(client, id), { change, was } = edits(id);
  if (!w || running.has(id)) return;
  const base = loose(w), old = unsaved(client, id).filter((k) => !isList(k, change[k]) && !same(was[k], base[k]));
  if (old.length) {
    put(id, { change: without(change, old), was: without(was, old) });
    toast("Something you typed here wasn’t saved, and it has been changed since. Check it still says what you want.");
  }
  if (unsaved(client, id).length) void saveNow(client, id);
}

/** Saves one thing and waits, for a button. It throws when BRDRS says no. */
export const saveListingNow = (client: QueryClient, id: string, change: Partial<Listing>) => inTurn(id, async () => {
  const before = cached(client, id) ?? (await read(client, id)), keys = Object.keys(change) as Key[];
  const w = needsReading(change as Loose, keys) ? await read(client, id) : before;
  for (const job of jobs(w, keys, change as Loose, loose(before))) learn(job, keepListing(client, await job.send()));
});

const LISTS_ARE_SAFE = ["seen", "days", "times"];
/** A list is saved whole, so look again first: somebody else may have added to it. */
const needsReading = (change: Loose, keys: Key[]) => keys.some((k) => isList(k, change[k]) && !LISTS_ARE_SAFE.includes(k));
function jobs(w: WholeListing, keys: Key[], mine: Loose, was: Loose) {
  const base = loose(w), l = { ...base };
  for (const k of keys) l[k] = trimmed(needsReading(mine, [k]) ? together((was[k] ?? []) as unknown[], base[k] as unknown[], mine[k] as unknown[]) : mine[k]);
  return jobsFor(w, l as unknown as Listing, keys);
}
const learn = (job: Job, now: WholeListing) => job.ids?.(now).forEach(([here, there]) => became.set(here, there));

async function read(client: QueryClient, id: string) {
  const before = cached(client, id), now = await wholeListing(id).queryFn();
  if (before && changedElsewhere(before, now, [])) put(id, { shared: true });
  client.setQueryData(listingKeys.one(id), now);
  return now;
}
/** Stock goes down when somebody buys, and prices are cleared when the country changes, so what's sold isn't compared. */
const NOT_THEIRS: Key[] = ["facts", "savedOn", "sentOn", "status", "changes", "pausedUntil", "event", "step", "seen", "rooms", "prices", "privatePrice", "privateSize", "menu", "tables", "products", "routes"];
function changedElsewhere(before: WholeListing, now: WholeListing, mine: Key[]) {
  const a = loose(before), b = loose(now);
  return (Object.keys(b) as Key[]).some((k) => !NOT_THEIRS.includes(k) && !mine.includes(k) && !same(a[k], b[k]));
}

const refusal = (error: unknown): error is ApiError => error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429;
async function send(client: QueryClient, id: string): Promise<boolean> {
  const keys = unsaved(client, id);
  if (!keys.length) return true;
  put(id, { busy: true });
  try {
    let w = cached(client, id) ?? (await read(client, id));
    if (needsReading(edits(id).change, keys)) w = await read(client, id);
    const { change: mine, was } = edits(id), all = jobs(w, keys, mine, was);
    put(id, { change: without(mine, keys.filter((k) => !all.some((j) => j.keys.includes(k)))) });
    for (const job of all) {
      try {
        const now = await job.send();
        if (changedElsewhere(w, now, job.keys)) put(id, { shared: true });
        learn(job, keepListing(client, now));
        settle(id, job.keys, mine, now);
        w = now;
      } catch (error) {
        if (!refusal(error)) throw error;
        // What they're looking at is out of date, so bring it up to date.
        if (error.status === 404 || hasCode(error, "PHOTOS_CHANGED", "REMOVED")) w = await read(client, id);
        const named = error.fieldErrors.map((f) => keyFor(f.path)).filter((k) => job.keys.includes(k));
        refuse(id, named.length ? named : job.keys, mine, sayWhy(error, named[0]));
      }
    }
    put(id, { busy: false, failed: false });
    return true;
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    put(id, { busy: false, failed: !refusal(error) });
    // Deleted, or no longer theirs to change.
    if (refusal(error)) {
      refuse(id, keys, edits(id).change, sayWhy(error));
      void client.resetQueries({ queryKey: listingKeys.one(id) });
      return true;
    }
    // Signed out: it goes when they're back.
    if (!(error instanceof ApiError && error.status === 401)) timers.set(id, setTimeout(() => void saveNow(client, id), 8000));
    return false;
  }
}

/** Takes away what's saved now, unless it has been changed again since it was sent. */
function settle(id: string, keys: Key[], sent: Loose, now: WholeListing) {
  const { change, was } = edits(id), base = loose(now), done: Key[] = [], before = { ...was };
  for (const k of keys) {
    if (change[k] !== sent[k]) before[k] = sent[k];
    // Keep a space somebody has just typed, or the next word joins the last one.
    else if (same(trimmed(sent[k]), base[k]) && !same(sent[k], base[k])) before[k] = base[k];
    else done.push(k);
  }
  put(id, { change: without(change, done), was: without(before, done) });
}

const NAMES: Partial<Record<Key, string>> = { invoiceEmail: "the email for invoices", checkIn: "the check-in time", checkOut: "the check-out time", openFrom: "the first night", doors: "the time doors open", ends: "the time it ends", opens: "the opening time", closes: "the closing time", sittings: "the sittings", video: "the video" };
function sayWhy(error: ApiError, key?: Key) {
  const why = errorMessage(error, "That didn’t save. Try again.");
  if (hasCode(error, "STILL_LIVE") && why.includes("Pick a vehicle")) return "A route still uses this vehicle. Move the route to another vehicle first, then remove it.";
  return key && /^(Too |Invalid )/.test(why) ? `Check ${NAMES[key] ?? "what you typed"}. We can’t save it the way it is.` : why;
}
function refuse(id: string, keys: Key[], sent: Loose, why: string) {
  const { change, refused } = edits(id), mine = keys.filter((k) => change[k] === sent[k]);
  if (!mine.length) return;
  if (open.has(id)) return put(id, { refused: { ...refused, ...Object.fromEntries(mine.map((k) => [k, why])) } });
  // They've left the page, so there's nowhere to put it right.
  put(id, { change: without(change, mine) });
  toast(`Your last change wasn’t saved. ${why}`);
}
/** Goes back to what's saved, for the parts BRDRS refused. */
function putBack(id: string) {
  const { change, was, refused } = edits(id), keys = Object.keys(refused) as Key[];
  if (keys.length) put(id, { change: without(change, keys), was: without(was, keys), refused: {} });
}

export type SaveState = "saved" | "saving" | "failed" | "refused";
/** For a page where people change a listing: how saving is going, and ways to hurry it up or give up on it. */
export function useAutosave(id: string) {
  const client = useQueryClient(), e = useEditsOf(id) ?? NONE, whole = useWholeListing(id).data, base = whole && loose(whole);
  useEffect(() => {
    if (!LIVE) return;
    const go = () => void saveNow(client, id), hide = () => { if (document.hidden && !held.has(id)) go(); };
    const stay = (ev: BeforeUnloadEvent) => { if (unsaved(client, id).length) ev.preventDefault(); };
    open.add(id);
    put(id, { shared: false });
    addEventListener("online", go);
    addEventListener("beforeunload", stay);
    document.addEventListener("visibilitychange", hide);
    return () => {
      open.delete(id);
      putBack(id);
      go();
      removeEventListener("online", go);
      removeEventListener("beforeunload", stay);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [client, id]);
  const refused = [...new Set(Object.values(e.refused))], waiting = (Object.keys(e.change) as Key[]).some((k) => !base || !same(trimmed(e.change[k]), base[k]));
  const state: SaveState = e.failed ? "failed" : refused.length ? "refused" : e.busy || waiting ? "saving" : "saved";
  return { state, refused, shared: e.shared, held: held.has(id), saveNow: () => saveNow(client, id), putBack: () => putBack(id) };
}

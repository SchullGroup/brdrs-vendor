"use client";
import { useSearchParams } from "next/navigation";

/** Today where the business is, from /vendor/me. The demo stays on one day, so every page tells the same story. */
export let TODAY = "2026-12-28";
export const setToday = (iso: string) => { TODAY = iso; };

const at = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const say = (iso: string, options: Intl.DateTimeFormatOptions) => at(iso).toLocaleDateString("en-GB", { timeZone: "UTC", ...options }).replace(",", "");

/** "Fri 8 Jan 2027" */
export const longDay = (iso: string) => say(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** "Fri 8 Jan" */
export const day = (iso: string) => say(iso, { weekday: "short", day: "numeric", month: "short" });
/** "January 2027" */
export const month = (iso: string) => say(iso, { month: "long", year: "numeric" });
/** "Fri 8 to Mon 11 Jan 2027" */
export const dates = (from: string, to: string) =>
  from.slice(0, 7) === to.slice(0, 7) ? `${say(from, { weekday: "short", day: "numeric" })} to ${longDay(to)}` : from.slice(0, 4) === to.slice(0, 4) ? `${day(from)} to ${longDay(to)}` : `${longDay(from)} to ${longDay(to)}`;

export function addDays(iso: string, n: number) {
  const d = at(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const nightsBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / 864e5);
/** 0 is Monday. */
export const weekday = (iso: string) => (at(iso).getUTCDay() + 6) % 7;

const SIGNS: Record<string, string> = { NGN: "₦", GHS: "GH₵", KES: "KSh ", RWF: "RF ", ZAR: "R", TTD: "TT$", JMD: "J$", BBD: "Bds$", XCD: "EC$", USD: "$", GBP: "£", EUR: "€", CAD: "CA$" };
export const sign = (code: string) => (SIGNS[code] ?? `${code} `).trim();
/** "₦247,500" */
/** A worked-out price, rounded to something people would really charge. Small amounts stay exact: £140 can't become £0. */
export const tidy = (amount: number) => { const step = amount >= 20_000 ? 500 : amount >= 2_000 ? 10 : 1; return Math.round(amount / step) * step; };
export const money = (amount: number, code = "NGN") => `${amount < 0 ? "-" : ""}${SIGNS[code] ?? `${code} `}${Math.abs(Math.round(amount)).toLocaleString("en-GB")}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
/** "Lagos, Accra and Nairobi" */
export const joined = (words: string[], and = "and") => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${and} ${words[words.length - 1]}`);
export const firstName = (name: string) => name.split(" ")[0];
export const uid = () => Math.random().toString(36).slice(2, 9);

/** Lets a reviewer open any state by address: ?show=empty, ?show=error… */
export const useShow = () => useSearchParams().get("show");
export const useParam = (name: string) => useSearchParams().get(name);

/** Copies text, and says whether it worked. */
export async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Countries BRDRS sells in, with the currency listings there are priced in and the busy seasons vendors price for. */
export interface Country { name: string; code: string; cities: { name: string; at: [number, number] }[]; seasons: { name: string; from: string; to: string }[] }
/* TODO(backend): countries, currencies and season dates come from BRDRS. Season dates are placeholders. */
const DETTY = { name: "Detty December", from: "2027-12-11", to: "2028-01-04" };
export const COUNTRIES: Country[] = [
  { name: "Nigeria", code: "NGN", cities: [{ name: "Lagos", at: [6.4541, 3.4346] }, { name: "Abuja", at: [9.0765, 7.3986] }], seasons: [DETTY, { name: "Easter weekend", from: "2027-03-26", to: "2027-03-29" }] },
  { name: "Ghana", code: "GHS", cities: [{ name: "Accra", at: [5.56, -0.205] }], seasons: [DETTY, { name: "Easter weekend", from: "2027-03-26", to: "2027-03-29" }] },
  { name: "Kenya", code: "KES", cities: [{ name: "Nairobi", at: [-1.2864, 36.8172] }], seasons: [DETTY] },
  { name: "Rwanda", code: "RWF", cities: [{ name: "Kigali", at: [-1.95, 30.0588] }], seasons: [DETTY] },
  { name: "South Africa", code: "ZAR", cities: [{ name: "Cape Town", at: [-33.9249, 18.4241] }], seasons: [DETTY] },
  { name: "Trinidad and Tobago", code: "TTD", cities: [{ name: "Port of Spain", at: [10.6596, -61.5019] }], seasons: [{ name: "Carnival", from: "2027-01-29", to: "2027-02-10" }] },
  { name: "Barbados", code: "BBD", cities: [{ name: "Bridgetown", at: [13.0975, -59.6165] }], seasons: [{ name: "Crop Over", from: "2027-07-24", to: "2027-08-03" }] },
  { name: "Jamaica", code: "JMD", cities: [{ name: "Kingston", at: [17.9712, -76.7936] }], seasons: [{ name: "Carnival", from: "2027-04-01", to: "2027-04-06" }] },
  { name: "St Lucia", code: "XCD", cities: [{ name: "Castries", at: [14.0101, -60.9875] }], seasons: [{ name: "Carnival", from: "2027-07-10", to: "2027-07-21" }] },
  { name: "Anguilla", code: "XCD", cities: [{ name: "The Valley", at: [18.2154, -63.0578] }], seasons: [{ name: "Summer Festival", from: "2027-07-30", to: "2027-08-08" }] },
  // Businesses based here join through the payment partner, so they need somewhere to put their listings.
  { name: "United Kingdom", code: "GBP", cities: [{ name: "London", at: [51.5074, -0.1278] }, { name: "Birmingham", at: [52.4862, -1.8904] }, { name: "Manchester", at: [53.4808, -2.2426] }], seasons: [{ name: "August bank holiday", from: "2027-08-28", to: "2027-08-30" }] },
  { name: "United States", code: "USD", cities: [{ name: "Atlanta", at: [33.749, -84.388] }, { name: "Houston", at: [29.7604, -95.3698] }, { name: "Miami", at: [25.7617, -80.1918] }, { name: "New York", at: [40.7128, -74.006] }], seasons: [{ name: "Labor Day weekend", from: "2027-09-03", to: "2027-09-06" }] },
  { name: "Canada", code: "CAD", cities: [{ name: "Toronto", at: [43.6532, -79.3832] }], seasons: [{ name: "Toronto Carnival", from: "2027-07-29", to: "2027-08-02" }] },
];
export const countryOf = (name: string) => COUNTRIES.find((c) => c.name === name) ?? COUNTRIES[0];

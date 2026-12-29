/* What the joining flow asks for, and of whom. Lists and wording are samples.
   TODO(backend): business types, countries and required documents should come from BRDRS settings. */

import salon from "../selling/media/gold-carnival.jpg";

export type TypeId = "hotel" | "short-let" | "restaurant" | "tour" | "agent" | "events" | "transport" | "beauty" | "shop";
export type DocId = "id" | "registration" | "right-to-let" | "food" | "insurance" | "vehicle" | "letter";

export interface BusinessType { id: TypeId; name: string; /** Finishes "I run …". */ say: string; note: string; img: string; focus?: string; /** When the business is in the Caribbean, if the usual photo is plainly somewhere else. */ mash?: string; line: string; papers: DocId[] }
export const TYPES: BusinessType[] = [
  { id: "hotel", name: "Hotel", say: "a hotel", note: "Rooms with a front desk", img: "/media/palm-pool.jpg", focus: "50% 72%", line: "Twelve quiet rooms, five minutes from the water", papers: [] },
  { id: "short-let", name: "Short let", say: "a short let", note: "A home, flat or villa guests have to themselves", img: "/media/hammock.jpg", focus: "42% 40%", line: "A two-bed flat with a pool and fast wifi", papers: ["right-to-let"] },
  { id: "restaurant", name: "Restaurant", say: "a restaurant", note: "Restaurants, bars, cafés and supper clubs", img: "/media/supper.jpg", line: "Long tables, loud music and party jollof", papers: ["food"] },
  { id: "tour", name: "Tour operator", say: "tours", note: "Tours, day trips, classes and boat rides", img: "/media/beach-drums-poster.jpg", mash: "/media/coconuts.jpg", focus: "50% 30%", line: "A morning walk with drummers on the beach", papers: [] },
  { id: "agent", name: "Travel agent or DMC", say: "a travel agency", note: "Whole trips planned and booked for people, or ground services for other agents", img: "/media/coconuts.jpg", line: "Ten days home, planned from the airport and back", papers: [] },
  { id: "events", name: "Events", say: "events", note: "Parties, fetes, shows and festivals", img: "/media/rooftop-bar.jpg", focus: "50% 30%", line: "A rooftop party every Sunday until late", papers: [] },
  { id: "transport", name: "Transport", say: "transport", note: "Airport pickups, drivers and boats", img: "/media/landing-poster.jpg", focus: "50% 40%", line: "Airport pickups with a driver who waits", papers: ["vehicle"] },
  { id: "beauty", name: "Beauty and wellness", say: "a salon or spa", note: "Hair, make-up, nails, massage and spas", img: salon.src, focus: "50% 20%", line: "Braids, make-up and a chair that’s ready when you land", papers: [] },
  { id: "shop", name: "Shop", say: "a shop", note: "Fashion, crafts, costumes and gifts", img: "/media/traveller.jpg", focus: "70% 30%", line: "Handmade leather bags and sandals", papers: [] },
];
export const typeOf = (id: string) => TYPES.find((t) => t.id === id) ?? TYPES[0];

export const photoOf = (type: string, country: string) => { const t = typeOf(type); return (countryOf(country).mash && t.mash) || t.img; };

/** `partner`: payouts are set up with BRDRS's payment partner. `direct`: BRDRS pays the business itself. */
export type Route = "partner" | "direct";
export interface Country { code: string; name: string; group: string; route: Route; money: string; mobile?: boolean; mash?: boolean; dial: string; city: string }
const direct = (group: string) => (code: string, name: string, money: string, dial: string, city: string, mobile = false): Country => ({ code, name, group, route: "direct", money, dial, city, mobile, mash: group === "The Caribbean" });
const africa = direct("Africa"), caribbean = direct("The Caribbean");
const partner = (group: string) => (code: string, name: string, money: string, dial: string, city: string): Country => ({ code, name, group, route: "partner", money, dial, city });
const north = partner("UK and North America"), europe = partner("Europe");
export const COUNTRIES: Country[] = [
  africa("NG", "Nigeria", "NGN", "+234", "Lagos"), africa("GH", "Ghana", "GHS", "+233", "Accra", true), africa("KE", "Kenya", "KES", "+254", "Nairobi", true), africa("RW", "Rwanda", "RWF", "+250", "Kigali", true), africa("ZA", "South Africa", "ZAR", "+27", "Cape Town"),
  caribbean("TT", "Trinidad and Tobago", "TTD", "+1 868", "Port of Spain"), caribbean("JM", "Jamaica", "JMD", "+1 876", "Kingston"), caribbean("BB", "Barbados", "BBD", "+1 246", "Bridgetown"), caribbean("LC", "St Lucia", "XCD", "+1 758", "Castries"), caribbean("AI", "Anguilla", "XCD", "+1 264", "The Valley"),
  north("GB", "United Kingdom", "GBP", "+44", "London"), north("US", "United States", "USD", "+1", "Atlanta"), north("CA", "Canada", "CAD", "+1", "Toronto"),
  europe("AT", "Austria", "EUR", "+43", "Vienna"), europe("BE", "Belgium", "EUR", "+32", "Brussels"), europe("BG", "Bulgaria", "EUR", "+359", "Sofia"), europe("HR", "Croatia", "EUR", "+385", "Zagreb"), europe("CY", "Cyprus", "EUR", "+357", "Nicosia"), europe("CZ", "Czechia", "CZK", "+420", "Prague"), europe("DK", "Denmark", "DKK", "+45", "Copenhagen"), europe("EE", "Estonia", "EUR", "+372", "Tallinn"), europe("FI", "Finland", "EUR", "+358", "Helsinki"), europe("FR", "France", "EUR", "+33", "Paris"), europe("DE", "Germany", "EUR", "+49", "Berlin"), europe("GR", "Greece", "EUR", "+30", "Athens"), europe("HU", "Hungary", "HUF", "+36", "Budapest"), europe("IS", "Iceland", "ISK", "+354", "Reykjavik"), europe("IE", "Ireland", "EUR", "+353", "Dublin"), europe("IT", "Italy", "EUR", "+39", "Rome"), europe("LV", "Latvia", "EUR", "+371", "Riga"), europe("LI", "Liechtenstein", "CHF", "+423", "Vaduz"), europe("LT", "Lithuania", "EUR", "+370", "Vilnius"), europe("LU", "Luxembourg", "EUR", "+352", "Luxembourg"), europe("MT", "Malta", "EUR", "+356", "Valletta"), europe("NL", "Netherlands", "EUR", "+31", "Amsterdam"), europe("NO", "Norway", "NOK", "+47", "Oslo"), europe("PL", "Poland", "PLN", "+48", "Warsaw"), europe("PT", "Portugal", "EUR", "+351", "Lisbon"), europe("RO", "Romania", "RON", "+40", "Bucharest"), europe("SK", "Slovakia", "EUR", "+421", "Bratislava"), europe("SI", "Slovenia", "EUR", "+386", "Ljubljana"), europe("ES", "Spain", "EUR", "+34", "Madrid"), europe("SE", "Sweden", "SEK", "+46", "Stockholm"),
];
export const countryOf = (code: string) => COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

/** The name as it reads after "in": "the United Kingdom". */
export const said = (code: string) => { const c = countryOf(code); return `${["GB", "US", "NL"].includes(c.code) ? "the " : ""}${c.name}`; };
const MONEY = new Intl.DisplayNames("en-GB", { type: "currency" });
/** "Nigerian naira", "Trinidad & Tobago dollars": how it reads after "we pay you in". */
export const moneyName = (code: string) => (MONEY.of(code) ?? code).replace(/ (\S+)$/, (_, last: string) => ` ${last.toLowerCase().replace(/^(dollar|pound|euro|cedi|shilling|franc)$/, "$1s")}`).replace(/^Euro$/, "euros");

/** Nobody needs these to join, but a business that has one gets priority. TODO(backend): how priority works is BRDRS's to decide. */
export const EXTRAS: DocId[] = ["insurance"];
/** TODO(copy): BRDRS hasn't confirmed which other documents each kind of business needs. */
export const PAPERS: Record<DocId, { name: string; ask: string }> = {
  id: { name: "Your ID", ask: "Passport, national ID or driving licence. Just the page with your photo." },
  registration: { name: "Business registration", ask: "The certificate from your company or business name registry." },
  "right-to-let": { name: "Your right to let the place", ask: "A title, a lease, or a letter from the owner." },
  food: { name: "Food permit", ask: "Your hygiene or food premises certificate." },
  insurance: { name: "Public liability insurance", ask: "The page that shows the policy dates." },
  vehicle: { name: "Vehicle papers", ask: "Registration and roadworthiness for one vehicle. Add the rest later." },
  letter: { name: "Letter from the owner", ask: "One line saying you can sign for the business, with their signature." },
};

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "2027-01-08" → "Fri 8 Jan 2027" */
export const day = (iso: string) => DAY.format(new Date(iso)).replaceAll(",", "");

export const CONTACT = "mailto:partners@brdrs.app"; // Already on the sign-in page.

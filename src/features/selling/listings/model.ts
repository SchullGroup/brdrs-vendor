import { countryOf, TODAY } from "../lib";

export type Kind = "stay" | "experience" | "restaurant" | "shop" | "transport";
export type ListingStatus = "live" | "draft" | "checking" | "changes" | "paused" | "removed";
export type PolicyId = "flexible" | "moderate" | "firm" | "none";

export interface Photo { id: string; /** An address, or "pic:name" for a sample photo. */ src: string; /** Width of the original, to warn about small ones. 0 when we don't know. */ width: number; /** What's in it, for people who can't see it. */ note?: string; /** Added to a live listing and not checked yet. */ waiting?: boolean }
export interface Room { id: string; name: string; count: number; bed: string; beds: number; guests: number; size: number; bath: string; price: number }
export interface Stop { id: string; name: string; note: string; minutes: number }
export interface Price { id: string; name: string; note: string; price: number; /** Under-fours, or a free night. */ free?: boolean; /** Tickets on sale, for events. */ count: number; /** How many of them are sold. */ sold?: number }
export interface Dish { id: string; name: string; section: string; note: string; price: number }
export interface TableSize { id: string; name: string; seats: number; count: number }
export interface Sitting { id: string; name: string; from: string; to: string; minutes: number }
export interface Product { id: string; name: string; note: string; price: number; stock: number }
export interface Vehicle { id: string; name: string; seats: number; bags: number; count: number }
export interface Route { id: string; from: string; to: string; vehicle: string; price: number }
export interface SeasonRate { id: string; name: string; from: string; to: string; /** Percent above (or below) the usual price. */ change: number; minNights: number; on: boolean }
export interface ChangeRequest { id: string; step: string; title: string; note: string; done: boolean }

/** What BRDRS says about a listing. The demo hasn't got any, so it works these out for itself below. */
export interface Facts {
  /** Only what a list needs: no photos but the cover, and nothing it sells. */
  row: boolean;
  branch: string | null;
  /** How many things are missing, how many quality checks are done, and the first one that isn't. */
  missing: number; done: number; of: number; todo?: { id: string; title: string; step: string } | null;
  /** These three are left out while something typed here hasn't been saved. */
  problems?: Problem[]; quality?: { id: string; title: string; done: boolean; step: string }[]; from?: number | null;
  /** Changes BRDRS asked for that aren't done. */
  asked: number;
  /** Edits to a live listing that travellers can't see yet. In a list we only know there are some. */
  waiting: { fields: string[]; photos: number; sent: boolean } | null;
  /** Papers by kind, with a link that opens for a few minutes. */
  papers: Record<string, { name: string; url: string | null }>;
  /** Its page on the website. */
  link: string;
  /** Why BRDRS took it down. */
  removed: string;
}

export interface Listing {
  id: string;
  facts?: Facts;
  /** An event, whatever kind of event it's called. */
  event?: boolean;
  /** Where travellers find it, for countries that could be either. */
  world?: "DETTY" | "MASH_UP";
  /** The business that sells it. */
  vendor: string;
  kind: Kind;
  status: ListingStatus;
  /** Hotel, Tour, Event, Cuisine… depends on the kind. */
  sub: string;
  name: string;
  about: string;
  country: string;
  city: string;
  area: string;
  address: string;
  at: [number, number] | null;
  photos: Photo[];
  video: string;
  policy: PolicyId | "";
  amenities: string[];
  /** The setup step to come back to, by its id. */
  step: string;
  /** Steps the vendor has been through, so untouched steps aren't shown as wrong. */
  seen: string[];
  savedOn: string;
  sentOn: string;
  changes: ChangeRequest[];
  pausedUntil: string;

  /* Stay */
  rooms: Room[];
  languages: string[];
  checkIn: string;
  checkOut: string;
  children: boolean;
  pets: boolean;
  parties: boolean;
  smoking: boolean;
  houseNote: string;
  /** Percent off for guests who give up the right to cancel. 0 is off. */
  nonRefundable: number;
  weekly: number;
  weekend: number;
  seasons: SeasonRate[];
  openFrom: string;
  openMonths: number;
  minNights: number;
  noticeDays: number;
  payout: string;
  taxName: string;
  taxId: string;
  invoiceEmail: string;
  documents: Record<string, string>;
  terms: boolean;

  /* Experience or event */
  highlights: string[];
  stops: Stop[];
  meet: "point" | "pickup";
  meetNote: string;
  zones: string[];
  included: string[];
  excluded: string[];
  bring: string[];
  prices: Price[];
  privatePrice: number;
  privateSize: number;
  days: number[];
  times: string[];
  capacity: number;
  cutoffHours: number;
  date: string;
  doors: string;
  ends: string;
  minAge: number;

  /* Restaurant, shop, transport */
  menu: Dish[];
  tables: TableSize[];
  sittings: Sitting[];
  products: Product[];
  opens: string;
  closes: string;
  handover: string[];
  vehicles: Vehicle[];
  routes: Route[];
  rideNote: string;
}

export const blank = (id: string, kind: Kind, today: string, vendor: string): Listing => ({
  id, vendor, kind, status: "draft", sub: "", name: "", about: "", country: "Nigeria", city: "Lagos", area: "", address: "", at: null, photos: [], video: "", policy: "", amenities: [],
  step: STEPS[kind][0].id, seen: [], savedOn: today, sentOn: "", changes: [], pausedUntil: "",
  rooms: [], languages: ["English"], checkIn: "14:00", checkOut: "11:00", children: true, pets: false, parties: false, smoking: false, houseNote: "", nonRefundable: 0, weekly: 0, weekend: 0, seasons: [],
  openFrom: today, openMonths: 12, minNights: 1, noticeDays: 1, payout: "", taxName: "", taxId: "", invoiceEmail: "", documents: {}, terms: false,
  highlights: [], stops: [], meet: "point", meetNote: "", zones: [], included: [], excluded: [], bring: [], prices: [], privatePrice: 0, privateSize: 8, days: [0, 1, 2, 3, 4, 5, 6], times: [], capacity: 0, cutoffHours: 24,
  date: "", doors: "20:00", ends: "02:00", minAge: 0, menu: [], tables: [], sittings: [], products: [], opens: "10:00", closes: "20:00", handover: [], vehicles: [], routes: [], rideNote: "",
});

/* ---------- Words that change with the kind of business ---------- */
interface KindWords {
  name: string;
  /** What one listing is called on the page. */
  a: string;
  subs: string[];
  subLabel: string;
  /** What guests pick from, and the heading above it. */
  choose: string;
  per: string;
  book: string;
  /** What the calendar counts. */
  unit: [one: string, many: string];
  guest: [one: string, many: string];
  minPhotos: number;
}
export const KINDS: Record<Kind, KindWords> = {
  stay: { name: "Stay", a: "a place to stay", subs: ["Hotel", "Apartment", "Villa", "Guesthouse", "Short-let"], subLabel: "Property type", choose: "Choose your room", per: "a night", book: "Book it", unit: ["room", "rooms"], guest: ["guest", "guests"], minPhotos: 5 },
  experience: { name: "Experience or event", a: "an experience or event", subs: ["Tour", "Class", "Day trip", "Beauty and wellness", "Event"], subLabel: "Category", choose: "Choose your ticket", per: "a person", book: "Get tickets", unit: ["place", "places"], guest: ["guest", "guests"], minPhotos: 3 },
  restaurant: { name: "Restaurant", a: "a restaurant", subs: ["Nigerian", "Pan-African", "Caribbean", "Seafood", "Grill", "Café"], subLabel: "Food", choose: "On the menu", per: "", book: "Book a table", unit: ["table", "tables"], guest: ["diner", "diners"], minPhotos: 3 },
  shop: { name: "Shop", a: "a shop", subs: ["Fashion", "Art and craft", "Food and drink", "Carnival wear", "Beauty"], subLabel: "What you sell", choose: "In the shop", per: "", book: "Add to basket", unit: ["order", "orders"], guest: ["customer", "customers"], minPhotos: 3 },
  transport: { name: "Transport", a: "a transport service", subs: ["Airport pickup", "Car and driver", "Boat"], subLabel: "Kind of ride", choose: "Choose your ride", per: "a ride", book: "Book a ride", unit: ["vehicle", "vehicles"], guest: ["passenger", "passengers"], minPhotos: 2 },
};
/** Hair, make-up, massage and spas: people pick a treatment, not an age group. */
export const isTreat = (l: Listing) => l.kind === "experience" && l.sub === "Beauty and wellness";
export const isEvent = (l: Listing) => l.kind === "experience" && (l.event ?? l.sub === "Event");
export const kindName = (l: Listing) => l.sub || KINDS[l.kind].name;
export const placeOf = (l: Listing) => [l.area, l.city].filter(Boolean).join(", ");
export const codeOf = (l: Listing) => countryOf(l.country).code;

export const STATUS: Record<ListingStatus, { name: string; tone: "good" | "warn" | "bad" | "info" | "plain" }> = {
  live: { name: "Live", tone: "good" },
  checking: { name: "Being checked", tone: "warn" },
  changes: { name: "Needs changes", tone: "bad" },
  draft: { name: "Draft", tone: "plain" },
  paused: { name: "Paused", tone: "info" },
  removed: { name: "Taken down", tone: "bad" },
};
/** Travellers know about it, so some edits wait to be checked first. */
export const isOut = (l: Listing) => l.status === "live" || l.status === "paused";

/** The price behind "From ₦…": the lowest one, or an experience's first age band, so a child's price never stands in for the adult one. */
export function fromPrice(l: Listing) {
  if (l.facts?.from !== undefined) return l.facts.from;
  const band = l.kind === "experience" && !isEvent(l) ? l.prices.find((p) => p.price > 0) : undefined;
  if (band) return band.price;
  const all = { stay: l.rooms.map((r) => r.price), experience: l.prices.map((p) => p.price), restaurant: l.menu.map((d) => d.price), shop: l.products.map((p) => p.price), transport: l.routes.map((r) => r.price) }[l.kind].filter((n) => n > 0);
  return all.length ? Math.min(...all) : null;
}

/* ---------- Cancellation: BRDRS standard policies ---------- */
/* TODO(copy): BRDRS to confirm the standard policies and their names. */
export const POLICIES: { id: PolicyId; name: string; line: string; steps: { when: string; back: string }[] }[] = [
  { id: "flexible", name: "Flexible", line: "Everything back up to 48 hours before.", steps: [{ when: "Up to 48 hours before", back: "Full refund" }, { when: "After that", back: "No refund" }] },
  { id: "moderate", name: "Moderate", line: "Everything back up to 5 days before, half after that.", steps: [{ when: "Up to 5 days before", back: "Full refund" }, { when: "Up to 24 hours before", back: "Half back" }, { when: "After that", back: "No refund" }] },
  { id: "firm", name: "Firm", line: "Everything back up to 14 days before, half up to 7 days.", steps: [{ when: "Up to 14 days before", back: "Full refund" }, { when: "Up to 7 days before", back: "Half back" }, { when: "After that", back: "No refund" }] },
  { id: "none", name: "No refunds", line: "Guests can pass their booking to someone else instead.", steps: [{ when: "Any time after booking", back: "No refund" }] },
];
export const policyOf = (id: PolicyId | "") => POLICIES.find((p) => p.id === id);

/* ---------- Setup steps, and what each one needs ---------- */
export interface Step { id: string; name: string; /** What still has to be fixed before the listing can be sent. */ check: (l: Listing) => string[] }
const need = (...rules: [bad: boolean, say: string][]) => rules.filter(([bad]) => bad).map(([, say]) => say);
const photosStep = (l: Listing) => {
  const min = KINDS[l.kind].minPhotos, short = min - l.photos.length;
  return need([short > 0, `Add ${short} more ${short === 1 ? "photo" : "photos"}. You need at least ${min}.`]);
};
const priceless = (items: { name: string; price: number }[]) => items.filter((i) => !i.price).map((i) => `Set a price for ${i.name || "every item"}.`);

export const STEPS: Record<Kind, Step[]> = {
  stay: [
    { id: "type", name: "Property type", check: (l) => need([!l.sub, "Pick what kind of place it is."]) },
    { id: "place", name: "Name and location", check: (l) => need([!l.name.trim(), "Give your place a name."], [!l.address.trim(), "Add the street address."], [!l.at, "Put the pin on the map."]) },
    { id: "rooms", name: "Rooms and units", check: (l) => need([!l.rooms.length, "Add at least one room or unit."]) },
    { id: "facilities", name: "Facilities", check: (l) => need([!l.amenities.length, "Pick at least one thing guests can use."], [!l.languages.length, "Pick at least one language your team speaks."]) },
    { id: "rules", name: "House rules", check: (l) => need([!l.policy, "Choose a cancellation policy."]) },
    { id: "photos", name: "Photos", check: photosStep },
    { id: "prices", name: "Prices", check: (l) => (l.rooms.length ? priceless(l.rooms) : ["Add a room first, then set its price."]) },
    { id: "calendar", name: "Calendar", check: (l) => need([!l.openFrom, "Choose the first night guests can book."]) },
    { id: "money", name: "Payment and tax", check: (l) => need([!l.payout, "Choose where your money goes."], [!l.taxName.trim(), "Add the name on your tax record."], [!l.invoiceEmail.includes("@"), "Add an email for invoices."]) },
    { id: "legal", name: "Licences and terms", check: (l) => need([!l.documents.registration, "Upload your business registration."], [!l.documents.licence, "Upload your operating licence."], [!l.terms, "Accept the vendor terms."]) },
    { id: "review", name: "Preview and send", check: () => [] },
  ],
  experience: [
    { id: "type", name: "Category", check: (l) => need([!l.sub, "Pick a category."]) },
    { id: "words", name: "Title and description", check: (l) => need([!l.name.trim(), "Give it a title."], [l.about.trim().length < 60, "Write a little more about it: at least 60 characters."]) },
    { id: "plan", name: "Itinerary", check: (l) => need([!l.stops.length, "Add at least one stop."]) },
    { id: "meet", name: "Meeting point", check: (l) => need([l.meet === "point" && !l.at, "Put the meeting point on the map."], [l.meet === "point" && !l.address.trim(), "Add the meeting point’s address."], [l.meet === "pickup" && !l.zones.length, "Add at least one pickup area."]) },
    { id: "included", name: "What’s included", check: (l) => need([!l.included.length, "List at least one thing that’s included."]) },
    { id: "prices", name: "Prices", check: (l) => (l.prices.length ? priceless(l.prices.filter((p) => !p.free)) : ["Add at least one price."]) },
    { id: "schedule", name: "Schedule", check: (l) => isEvent(l) ? need([!l.date, "Choose the date."], [l.status === "draft" && !!l.date && l.date < TODAY, "That date has gone. Choose one that’s still to come."]) : need([!l.times.length, "Add at least one start time."], [!l.days.length, "Pick the days you run it."], [!l.capacity, "Say how many people can join."]) },
    { id: "policy", name: "Cancellation", check: (l) => need([!l.policy, "Choose a cancellation policy."]) },
    { id: "photos", name: "Photos and video", check: photosStep },
    { id: "review", name: "Preview and send", check: () => [] },
  ],
  restaurant: [
    { id: "basics", name: "The basics", check: (l) => need([!l.name.trim(), "Give your restaurant a name."], [!l.sub, "Pick the kind of food."], [!l.address.trim(), "Add the street address."]) },
    { id: "menu", name: "Menu", check: (l) => (l.menu.length ? priceless(l.menu) : ["Add at least one dish."]) },
    { id: "tables", name: "Tables and sittings", check: (l) => need([!l.tables.length, "Add your tables."], [!l.sittings.length, "Add at least one sitting."], [!l.policy, "Choose a cancellation policy."]) },
    { id: "photos", name: "Photos", check: photosStep },
    { id: "review", name: "Preview and send", check: () => [] },
  ],
  shop: [
    { id: "basics", name: "The basics", check: (l) => need([!l.name.trim(), "Give your shop a name."], [!l.sub, "Pick what you sell."], [!l.address.trim(), "Add the street address."]) },
    { id: "products", name: "Products", check: (l) => (l.products.length ? priceless(l.products) : ["Add at least one product."]) },
    { id: "handover", name: "Hours and handover", check: (l) => need([!l.handover.length, "Pick how customers get their order."], [!l.policy, "Choose what happens with returns."]) },
    { id: "photos", name: "Photos", check: photosStep },
    { id: "review", name: "Preview and send", check: () => [] },
  ],
  transport: [
    { id: "basics", name: "The basics", check: (l) => need([!l.name.trim(), "Give your service a name."], [!l.sub, "Pick the kind of ride."]) },
    { id: "vehicles", name: "Vehicles", check: (l) => need([!l.vehicles.length, "Add at least one vehicle."]) },
    { id: "routes", name: "Routes and prices", check: (l) => (l.routes.length ? priceless(l.routes.map((r) => ({ name: `${r.from} to ${r.to}`, price: r.price }))) : ["Add at least one route."]).concat(l.policy ? [] : ["Choose a cancellation policy."]) },
    { id: "papers", name: "Licences", check: (l) => need([!l.documents.permit, "Upload your transport permit."], [!l.documents.insurance, "Upload your vehicle insurance."]) },
    { id: "photos", name: "Photos", check: photosStep },
    { id: "review", name: "Preview and send", check: () => [] },
  ],
};

export interface Problem { step: string; stepName: string; text: string }
export const problems = (l: Listing): Problem[] => l.facts?.problems ?? STEPS[l.kind].flatMap((s) => s.check(l).map((text) => ({ step: s.id, stepName: s.name, text })));

/** What one step still needs. */
export const missingIn = (l: Listing, step: Step) => (l.facts?.problems ? problems(l).filter((p) => p.step === step.id).map((p) => p.text) : step.check(l));

/** What makes a listing easy to say yes to. Only the first kind of item stops it going live; these help it sell. For one in a list, use `score`. */
export function quality(l: Listing) {
  const { minPhotos } = KINDS[l.kind], more = minPhotos + 3;
  const all: { id: string; title: string; note: string; done: boolean; step: string }[] = [
    { id: "ready", title: "Everything required is filled in", note: "Guests can’t book until this is done.", done: !problems(l).length, step: problems(l)[0]?.step ?? "review" },
    { id: "photos", title: `${more} photos or more`, note: `You have ${l.photos.length}. Show the ${{ stay: "bathroom, the view and the way in", experience: "people taking part", restaurant: "room as well as the food", shop: "things people take home, one at a time", transport: "seats, the boot and the driver" }[l.kind]}.`, done: l.photos.length >= more, step: "photos" },
    { id: "sharp", title: "Sharp, wide photos", note: "Every photo should be at least 1,000 pixels wide.", done: l.photos.length > 0 && l.photos.every((p) => p.width >= 1000), step: "photos" },
    { id: "words", title: "A description worth reading", note: "Aim for 120 characters. Say what it feels like, not only what it has.", done: l.about.trim().length >= 120, step: { stay: "place", experience: "words", restaurant: "basics", shop: "basics", transport: "basics" }[l.kind] },
  ];
  if (l.kind === "stay") all.push(
    { id: "amenities", title: "Six facilities or more", note: "Guests filter by Wi-Fi, backup power and parking.", done: l.amenities.length >= 6, step: "facilities" },
    { id: "season", title: "A price for your busiest season", note: "Set it before guests start booking those dates.", done: l.seasons.some((s) => s.on), step: "prices" },
  );
  if (l.kind === "experience") all.push(
    { id: "highlights", title: "Three highlights", note: "The reasons people book, in a few words each.", done: l.highlights.length >= 3, step: "words" },
    { id: "bring", title: "What to bring", note: "Fewer questions before the day.", done: l.bring.length > 0, step: "included" },
  );
  if (l.kind === "restaurant") all.push({ id: "menu", title: "Six dishes or more", note: "Menus with prices answer the first question diners ask.", done: l.menu.length >= 6, step: "menu" });
  if (l.kind === "shop") all.push({ id: "products", title: "Four products or more", note: "Give people a reason to look around.", done: l.products.length >= 4, step: "products" });
  if (l.kind === "transport") all.push({ id: "note", title: "What happens at pickup", note: "Tell passengers where to look for the driver.", done: l.rideNote.trim().length > 0, step: "routes" });
  // BRDRS decides what's done. The advice under each one is written here.
  const said = l.facts?.row ? (l.facts.todo ? [{ ...l.facts.todo, done: false }] : []) : l.facts?.quality;
  return said?.map((q) => ({ ...q, note: all.find((x) => x.id === q.id)?.note ?? "" })) ?? all;
}
/** The same in numbers, with the first thing left to do. */
export function score(l: Listing) {
  if (l.facts?.row) return { done: l.facts.done, of: l.facts.of, next: l.facts.todo?.title };
  const all = quality(l);
  return { done: all.filter((q) => q.done).length, of: all.length, next: all.find((q) => !q.done)?.title };
}
export const howManyMissing = (l: Listing) => (l.facts?.row ? l.facts.missing : problems(l).length);

/* ---------- Picking lists ---------- */
export const AMENITIES: { group: string; items: string[] }[] = [
  { group: "Essentials", items: ["Wi-Fi", "Backup power", "Air conditioning", "Hot water", "Parking", "Security"] },
  { group: "Food and drink", items: ["Breakfast", "Kitchen", "Restaurant", "Bar", "Room service"] },
  { group: "Things to enjoy", items: ["Pool", "Gym", "Beach access", "Garden", "Terrace", "Smart TV"] },
  { group: "Getting in and around", items: ["Step-free entrance", "Lift", "Airport pickup", "Late check-in"] },
];
export const LANGUAGES = ["English", "Yoruba", "Igbo", "Hausa", "Pidgin", "Twi", "Swahili", "Kinyarwanda", "French", "Patois", "Spanish"];
export const BEDS = ["King", "Queen", "Double", "Twin", "Single", "Bunk"];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DOCS: Record<"registration" | "licence" | "insurance" | "permit", { name: string; note: string; optional?: boolean }> = {
  registration: { name: "Business registration", note: "The certificate that shows your registered name." },
  licence: { name: "Operating licence", note: "Your hotel, short-let or tourism licence." },
  insurance: { name: "Insurance", note: "Your current policy document." },
  permit: { name: "Transport permit", note: "Your commercial driving or operator permit." },
};
export const changesLeft = (l: Listing) => l.facts?.asked ?? l.changes.filter((c) => !c.done).length;

import { sendListing, type ListingKindCode, type ListingOption, type ListingRow, type OptionKind, type WholeListing } from "@/lib/api/listings";
import { blank, STEPS, type Kind, type Listing, type ListingStatus, type PolicyId } from "./model";

/* Between what BRDRS keeps (lib/api/listings.ts) and the one shape every listing screen uses (model.ts). */

const KIND: Record<ListingKindCode, Kind> = { STAY: "stay", EXPERIENCE: "experience", EVENT: "experience", RESTAURANT: "restaurant", SHOP: "shop", TRANSPORT: "transport" };
const dayIn = (iso: string | null | undefined, timeZone: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone }) : "");

/** Works for a row in a list too, which only has the start of it. */
export function asListing(w: ListingRow & Partial<WholeListing>, vendor = "", timeZone = "UTC"): Listing {
  const kind = KIND[w.kind], whole = !!w.options, all = (k: OptionKind) => (w.options ?? []).filter((o) => o.kind === k);
  const text = (o: ListingOption, k: string) => String(o.details[k] ?? ""), group = all("PRIVATE")[0], { documents = {}, ...details } = w.details ?? {};
  return {
    ...blank(w.id, kind, dayIn(w.savedAt, timeZone), vendor),
    ...(details as Partial<Listing>), // the same names on both sides
    step: w.step || STEPS[kind][0].id,
    documents: Object.fromEntries(Object.entries(documents).map(([k, d]) => [k, d.name])),
    status: w.status.toLowerCase() as ListingStatus, event: w.kind === "EVENT", world: w.world,
    sub: w.subType, name: w.title, about: w.about ?? "", country: w.country, city: w.city, area: w.area, address: w.address ?? "",
    at: w.latitude == null || w.longitude == null ? null : [w.latitude, w.longitude],
    photos: w.photos?.map((p) => ({ id: p.id, src: p.url, width: p.width ?? 0, note: p.note, waiting: p.waiting })) ?? (w.photo ? [{ id: "cover", src: w.photo, width: 0 }] : []),
    policy: (w.policy?.toLowerCase() ?? "") as PolicyId | "", minAge: w.minAge ?? 0,
    // On one that's already out, only edits that are being checked have been "sent".
    sentOn: dayIn(w.status === "LIVE" || w.status === "PAUSED" ? w.waiting?.sentAt : w.submittedAt, timeZone),
    changes: w.changes ?? [], pausedUntil: w.pausedUntil ?? "", ...(w.date && { date: w.date }),
    rooms: all("ROOM").map((o) => ({ id: o.id, name: o.name, count: o.quantity ?? 1, bed: text(o, "bed"), beds: Number(o.details.beds ?? 1), guests: o.guests, size: Number(o.details.size ?? 0), bath: text(o, "bath"), price: o.price })),
    prices: all("TICKET").map((o) => ({ id: o.id, name: o.name, note: o.note, price: o.price, free: !!o.details.free, count: o.quantity ?? 0, sold: o.sold })),
    ...(group && { privatePrice: group.price, privateSize: group.guests }),
    menu: all("DISH").map((o) => ({ id: o.id, name: o.name, section: text(o, "section"), note: o.note, price: o.price })),
    tables: all("TABLE").map((o) => ({ id: o.id, name: o.name, seats: o.guests, count: o.quantity ?? 1 })),
    products: all("PRODUCT").map((o) => ({ id: o.id, name: o.name, note: o.note, price: o.price, stock: o.quantity ?? 0 })),
    routes: all("ROUTE").map((o) => ({ id: o.id, from: text(o, "from"), to: text(o, "to"), vehicle: text(o, "vehicle"), price: o.price })),
    facts: {
      row: !whole, branch: w.branchId, missing: w.problemCount, done: w.qualityDone, of: w.qualityOf, todo: w.todo, asked: w.changesLeft, from: w.fromPrice,
      problems: w.problems, quality: w.quality?.items, link: w.link ?? "", removed: w.removedReason ?? "", papers: documents,
      waiting: w.waiting ? { fields: w.waiting.fields, photos: w.waiting.photos, sent: !!w.waiting.sentAt } : !whole && w.hasWaitingEdits ? { fields: [], photos: 0, sent: false } : null,
    },
  };
}

/* ---------- And back ---------- */
type Key = keyof Listing;
const FIELDS: Partial<Record<Key, string>> = { name: "title", about: "about", sub: "subType", world: "world", country: "country", city: "city", area: "area", address: "address", minAge: "minAge", policy: "policy" };
const ANY = ["step", "seen", "amenities", "languages", "video"], DATED = ["weekend", "seasons"], OUTING = ["highlights", "stops", "meet", "meetNote", "zones", "included", "excluded", "bring", "cutoffHours"];
/** What each kind is asked. Anything else is left out, because BRDRS refuses answers to questions it didn't ask. */
const DETAILS: Record<ListingKindCode, string[]> = {
  STAY: [...ANY, ...DATED, "checkIn", "checkOut", "children", "pets", "parties", "smoking", "houseNote", "nonRefundable", "weekly", "openFrom", "openMonths", "minNights", "noticeDays", "payout", "taxName", "taxId", "invoiceEmail", "terms"],
  EXPERIENCE: [...ANY, ...DATED, ...OUTING, "days", "times", "capacity"],
  EVENT: [...ANY, ...OUTING, "date", "doors", "ends"],
  RESTAURANT: [...ANY, "sittings"],
  SHOP: [...ANY, "opens", "closes", "handover"],
  TRANSPORT: [...ANY, ...DATED, "vehicles", "rideNote"],
};
type Item = { id: string; [k: string]: unknown };
const OPTIONS: { kind: OptionKind; keys: Key[]; of: ListingKindCode[]; from: (l: Listing, event: boolean) => Item[] }[] = [
  { kind: "ROOM", keys: ["rooms"], of: ["STAY"], from: (l) => l.rooms.map((r) => ({ id: r.id, name: r.name, price: r.price, quantity: r.count, guests: r.guests, details: { ...(r.bed && { bed: r.bed }), beds: r.beds, size: r.size, ...(r.bath && { bath: r.bath }) } })) },
  { kind: "TICKET", keys: ["prices"], of: ["EXPERIENCE", "EVENT"], from: (l, event) => l.prices.map((p) => ({ id: p.id, name: p.name, note: p.note, price: p.free ? 0 : p.price, ...(event && { quantity: p.count }), details: { free: !!p.free } })) },
  { kind: "PRIVATE", keys: ["privatePrice", "privateSize"], of: ["EXPERIENCE"], from: (l) => (l.privatePrice ? [{ id: "private", price: l.privatePrice, guests: l.privateSize }] : []) },
  { kind: "TABLE", keys: ["tables"], of: ["RESTAURANT"], from: (l) => l.tables.map((t) => ({ id: t.id, name: t.name, price: 0, quantity: t.count, guests: t.seats })) },
  { kind: "DISH", keys: ["menu"], of: ["RESTAURANT"], from: (l) => l.menu.map((d) => ({ id: d.id, name: d.name, note: d.note, price: d.price, details: { section: d.section } })) },
  { kind: "PRODUCT", keys: ["products"], of: ["SHOP"], from: (l) => l.products.map((p) => ({ id: p.id, name: p.name, note: p.note, price: p.price, quantity: p.stock })) },
  { kind: "ROUTE", keys: ["routes"], of: ["TRANSPORT"], from: (l) => l.routes.map((r) => ({ id: r.id, name: `${r.from} to ${r.to}`, price: r.price, details: { from: r.from, to: r.to, vehicle: r.vehicle } })) },
];

export interface Job { keys: Key[]; send: () => Promise<WholeListing>; /** Ids made up here, with the ones BRDRS gave them. */ ids?: (now: WholeListing) => [string, string][] }

/** The requests that save these parts of `l`, in the order they have to go. Parts this kind of listing doesn't have are left out. */
export function jobsFor(w: WholeListing, l: Listing, keys: Key[]): Job[] {
  const kind = keys.includes("sub") && (w.kind === "EVENT" || w.kind === "EXPERIENCE") ? (l.sub === "Event" ? "EVENT" : "EXPERIENCE") : w.kind;
  const fields = keys.filter((k) => k in FIELDS && (k !== "policy" || l.policy)), details = keys.filter((k) => DETAILS[kind].includes(k)), pin = keys.filter((k) => k === "at");
  const jobs: Job[] = [];
  if (fields.length || details.length || pin.length) {
    const body = {
      ...Object.fromEntries(fields.map((k) => [FIELDS[k], k === "policy" ? l.policy.toUpperCase() : l[k]])),
      ...(pin.length && { latitude: l.at?.[0] ?? null, longitude: l.at?.[1] ?? null }),
      ...(details.length && { details: Object.fromEntries(details.map((k) => [k, l[k]])) }),
    };
    jobs.push({ keys: [...fields, ...details, ...pin], send: () => sendListing.save(w.id, body) });
  }
  for (const o of OPTIONS) {
    const mine = keys.filter((k) => o.keys.includes(k));
    if (!mine.length || !o.of.includes(kind)) continue;
    const had = w.options.filter((x) => x.kind === o.kind), items = o.from(l, kind === "EVENT");
    const sent = items.map(({ id, ...rest }) => ({ ...rest, ...(o.kind === "PRIVATE" ? had[0] && { id: had[0].id } : had.some((x) => x.id === id) && { id }) }));
    jobs.push({ keys: mine, send: () => sendListing.options(w.id, o.kind, sent), ids: (now) => now.options.filter((x) => x.kind === o.kind).flatMap((x, i) => (items[i] && items[i].id !== x.id ? [[items[i].id, x.id]] : [])) });
  }
  if (keys.includes("photos")) jobs.push({ keys: ["photos"], send: () => sendListing.photoOrder(w.id, l.photos.map((p) => p.id)) });
  return jobs;
}
/** Which part of a listing BRDRS means when it names one of its own fields. */
export const keyFor = (path: string) => { const name = path.split(".").filter((p) => p !== "details")[0]; return ((Object.keys(FIELDS) as Key[]).find((k) => FIELDS[k] === name) ?? (name === "latitude" || name === "longitude" ? "at" : name)) as Key; };

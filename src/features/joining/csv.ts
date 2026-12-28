/* Reading a vendor's spreadsheet: split it, match its columns to ours, and check each row. */

export type FieldId = "name" | "city" | "price" | "currency" | "guests" | "about";
export interface FieldInfo { id: FieldId; name: string; note: string; must?: boolean; also: string[] }
export const FIELDS: FieldInfo[] = [
  { id: "name", name: "Name", note: "What guests will see", must: true, also: ["item", "title", "listing", "room", "service", "property"] },
  { id: "city", name: "Town or city", note: "Where it is", must: true, also: ["town", "city", "location", "area", "place"] },
  { id: "price", name: "Price", note: "Per night, person or trip", must: true, also: ["cost", "rate", "amount", "per night"] },
  { id: "currency", name: "Currency", note: "NGN, GHS, TTD and so on", also: ["money", "ccy"] },
  { id: "guests", name: "Most guests", note: "How many it takes", also: ["sleeps", "capacity", "people", "max"] },
  { id: "about", name: "Description", note: "A line or two", also: ["notes", "details", "summary", "info"] },
];
export const TEMPLATE = [["Name", "Town or city", "Price", "Currency", "Most guests", "Description"], ["Garden room", "Lagos", "185000", "NGN", "2", "Ground floor, opens onto the courtyard"], ["Sunset cruise", "Lagos", "45000", "NGN", "8", "Two hours on the lagoon with drinks"]];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

export type Matches = Partial<Record<FieldId, number>>;
/** A first guess at which of their columns is which. */
export function guess(head: string[]): Matches {
  const used = new Set<number>(), out: Matches = {};
  for (const f of FIELDS) {
    const at = head.findIndex((h, i) => !used.has(i) && [f.name.toLowerCase(), ...f.also].some((w) => h.toLowerCase() === w || h.toLowerCase().includes(w)));
    if (at >= 0) { out[f.id] = at; used.add(at); }
  }
  return out;
}

export type Row = Record<FieldId, string> & { line: number };
export const toRows = (body: string[][], m: Matches): Row[] => body.map((cells, i) => ({ line: i + 2, ...(Object.fromEntries(FIELDS.map((f) => [f.id, m[f.id] === undefined ? "" : (cells[m[f.id] as number] ?? "")])) as Record<FieldId, string>) }));
export function wrongWith(row: Row, all: Row[]): Partial<Record<FieldId, string>> {
  const p: Partial<Record<FieldId, string>> = {};
  if (!row.name) p.name = "There's no name.";
  else if (all.some((r) => r.line < row.line && r.name.toLowerCase() === row.name.toLowerCase())) p.name = "Another row has the same name.";
  if (!row.city) p.city = "There's no town or city.";
  const price = Number(row.price.replace(/[^\d.]/g, ""));
  if (!row.price) p.price = "There's no price.";
  else if (/[a-z]/i.test(row.price) || !price) p.price = "Write the price as a number, like 25000.";
  if (row.guests && !/^\d+$/.test(row.guests)) p.guests = "Write guests as a number.";
  return p;
}

/** For reviewing without a file. */
export const SAMPLE_CSV = `Item,Town,Cost per night,Sleeps,Notes,Colour
Garden room,Lagos,185000,2,"Ground floor, opens onto the courtyard",Green
Ocean room,Lagos,247500,2,Top floor with a balcony,Blue
Family suite,Lagos,320000,5,Two bedrooms and a kitchen,White
Lagoon studio,Lagos,25k,2,Small and quiet,Grey
Courtyard flat,Abuja,140000,4,Close to the city gate,
Garden room,Lagos,185000,2,,Green
Hill house,,410000,8,Sleeps a big family,Brown
Poolside room,Lagos,210000,2,Steps from the pool,Blue
Roof terrace suite,Lagos,390000,3,Private terrace,White
Market loft,Abuja,95000,2,Above the craft market,Red
Palm cottage,Lagos,175000,3,Own entrance and garden,Green
Quiet single,Lagos,88000,1,For people travelling alone,Grey`;

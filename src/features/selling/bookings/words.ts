import { nights, rooms } from "@/components/bookings/status";
import type { BookingDetail } from "@/lib/api/bookings";
import type { AskedChange } from "@/lib/api/requests";
import { dates, longDay, nightsBetween, plural } from "../lib";

/** What they asked for, as it reads after "would like": "a Lagoon room", "a table for 9", "12 Sunset seats". */
export function wantOf(b: Pick<BookingDetail, "stay" | "items" | "partySize" | "kind" | "title" | "option">) {
  if (b.stay) {
    const { roomType: type } = b.stay;
    if (b.stay.rooms !== 1 || !type) return rooms(b.stay);
    return /^whole /i.test(type) ? `the ${type.toLowerCase()}` : `${/^[aeiou]/i.test(type) ? "an" : "a"} ${type}`;
  }
  const item = b.items[0];
  if (!item) return `a place for ${b.partySize}`;
  // A plan from a Group Trip has only a title.
  if (b.option) {
    if (b.kind === "RESTAURANT") return `a table for ${b.partySize}`;
    if (b.kind === "EXPERIENCE") return `${plural(item.quantity, "place")} on ${b.title}`;
    if (b.kind === "EVENT") return `${plural(item.quantity, "ticket")} for ${b.title}`;
    return `the ${b.option}`;
  }
  if (item.unitLabel.startsWith("ticket")) return plural(item.quantity, item.name);
  return item.name === "Dinner and drinks" || item.unitPrice === 0 ? `a table for ${b.partySize}` : `the ${item.name}`;
}
/** "Fri 15 to Mon 18 Jan 2027" or "Thu 31 Dec 2026 at 20:30" */
export const whenOf = (b: Pick<BookingDetail, "stay" | "date" | "startTime">) => (b.stay ? dates(b.stay.checkInDate, b.stay.checkOutDate) : `${longDay(b.date)} at ${b.startTime}`);
/** What they want changed, as it reads after "would like". */
export function changeOf({ kind, from, to, needsPrice, booking }: AskedChange) {
  if (kind === "DATES") return !to ? "another day" : !needsPrice ? "other dates" : nightsBetween(from!, to) > nightsBetween(booking.from!, booking.to!) ? "to stay longer" : "a shorter stay";
  return { TIME: "another time", SIZE: "to change how many are coming", NAME: "to change the name", OTHER: "to change something" }[kind];
}
export const lengthOf = (b: Pick<BookingDetail, "stay" | "partySize">) => (b.stay ? nights(b.stay.nights) : plural(b.partySize, "guest"));

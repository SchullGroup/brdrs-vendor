import type { Availability, Booking, DateBlock, Service, Table } from "@/store/vendor-store";

export const services: Service[] = ["lunch", "dinner"];

// "2026-10-09" + "21:00" → that moment in Lagos (UTC+1 all year, no daylight saving).
export const lagosDateTime = (date: string, time: string) => `${date}T${time}:00+01:00`;

export const addMinutes = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();

export const minutesBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 60_000;

// Confirmed bookings hold their seats and tables (no-shows did too); pending requests don't.
const holdsSeats = (b: Booking) => b.status === "confirmed" || b.status === "no_show";

const overlaps = (b: Booking, startsAt: string, endsAt: string) =>
  Date.parse(b.startsAt) < Date.parse(endsAt) && Date.parse(b.endsAt) > Date.parse(startsAt);

// A block covers a slot on its dates, and within its times if it has them.
export const isBlocked = (blocks: DateBlock[], date: string, time: string) =>
  blocks.some((b) => b.from <= date && date <= b.to && (!b.times || (b.times.from <= time && time < b.times.to)));

export type Slot = { service: Service; time: string; booked: number; available: number; blocked: boolean };

// Each slot on a date, with the seats taken by confirmed bookings that overlap it. `bookings` and
// `blocks` are the branch's own; `ignoreId` leaves out the booking being moved.
export function daySlots(
  date: string,
  capacity: number,
  availability: Availability,
  bookings: Booking[],
  blocks: DateBlock[],
  ignoreId?: string,
): Slot[] {
  return services.flatMap((service) =>
    availability.slots[service].map((time) => {
      const startsAt = lagosDateTime(date, time);
      const booked = seatsTaken(startsAt, addMinutes(startsAt, availability.durationMinutes), bookings, ignoreId);
      return { service, time, booked, available: Math.max(0, capacity - booked), blocked: isBlocked(blocks, date, time) };
    }),
  );
}

// Guests of confirmed bookings that overlap the window.
export const seatsTaken = (startsAt: string, endsAt: string, bookings: Booking[], ignoreId?: string) =>
  bookings
    .filter((b) => b.id !== ignoreId && holdsSeats(b) && overlaps(b, startsAt, endsAt))
    .reduce((sum, b) => sum + b.partySize, 0);

// Whether another confirmed booking holds the table at any point in the window.
export const tableTaken = (table: Table, startsAt: string, endsAt: string, bookings: Booking[], ignoreId?: string) =>
  bookings.some(
    (b) => b.id !== ignoreId && holdsSeats(b) && b.tables.some((t) => t.name === table.name) && overlaps(b, startsAt, endsAt),
  );

// Free tables, largest first, until they seat `seats` guests. null = not enough free tables.
export function allocateTables(free: Table[], seats: number): Table[] | null {
  const picked: Table[] = [];
  let total = 0;
  for (const table of [...free].sort((a, b) => b.seats - a.seats || a.name.localeCompare(b.name))) {
    if (total >= seats) break;
    picked.push(table);
    total += table.seats;
  }
  return total >= seats ? picked.sort((a, b) => a.name.localeCompare(b.name)) : null;
}

// [Table 04, Table 05] → "Table 04 + Table 05"
export const tablesLabel = (tables: Table[]) => tables.map((t) => t.name).join(" + ");

export const seatCount = (tables: Table[]) => tables.reduce((sum, t) => sum + t.seats, 0);

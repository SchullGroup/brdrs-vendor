import { weekdayLabel } from "@/lib/labels";
import { weekdays, type Branch, type OpeningHours } from "@/store/vendor-store";

export type HoursRow = { days: string; hours: OpeningHours | null }; // null = closed

const same = (a: OpeningHours | null, b: OpeningHours | null) =>
  a?.opensAt === b?.opensAt && a?.closesAt === b?.closesAt;

// Consecutive days with the same hours share a row: "Monday–Thursday", "Sunday".
export function groupHours(hours: Branch["hours"]): HoursRow[] {
  const groups: { from: number; to: number }[] = [];
  weekdays.forEach((day, i) => {
    const last = groups.at(-1);
    if (last && same(hours[weekdays[last.to]], hours[day])) last.to = i;
    else groups.push({ from: i, to: i });
  });
  return groups.map(({ from, to }) => ({
    days:
      from === to ? weekdayLabel[weekdays[from]] : `${weekdayLabel[weekdays[from]]}–${weekdayLabel[weekdays[to]]}`,
    hours: hours[weekdays[from]],
  }));
}

// "12:00 · 13:30, 15:00" → ["12:00", "13:30", "15:00"], sorted and without repeats; null if any
// part isn't a 24-hour time. For slot and departure lists typed into one field.
export function parseTimes(text: string) {
  const times = text
    .split(/[\s·,]+/)
    .filter(Boolean)
    .map((part) => /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(part));
  if (times.some((m) => !m)) return null;
  return [...new Set(times.map((m) => `${m![1].padStart(2, "0")}:${m![2]}`))].sort();
}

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

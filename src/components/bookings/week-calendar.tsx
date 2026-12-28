import Link from "next/link";
import type { BookingCalendar, BookingListItem } from "@/lib/api/bookings";
import { useAnswers } from "./answers";
import { guests, nights } from "./status";

const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

// "2026-10-07" → "Wed 7"
function dayLabel(date: string) {
  return { weekday: weekdayFormat.format(new Date(`${date}T00:00:00Z`)), day: Number(date.slice(8)) };
}

/** Seven days side by side on wide screens, one under the other below that. */
export function WeekCalendar({ days, bookings }: { days: BookingCalendar["days"]; bookings: BookingListItem[] }) {
  const { settle, href } = useAnswers();
  const live = bookings.map(settle).filter((b) => b.status !== "DECLINED" && b.status !== "CANCELLED");

  return (
    <ol className="k-card flush grid divide-y divide-(--line) overflow-hidden xl:grid-cols-7 xl:divide-x xl:divide-y-0">
      {days.map(({ date, isToday }) => {
        const { weekday, day } = dayLabel(date);
        const entries = live.filter((b) => b.date === date); // The API sorts by date, then time.
        return (
          <li key={date} className={`grid grid-cols-[62px_minmax(0,1fr)] gap-3 p-4 xl:min-h-64 xl:grid-cols-1 xl:content-start xl:gap-4 xl:p-3 ${isToday ? "bg-(--tint)" : ""}`}>
            <p className="xl:px-1.5 xl:pt-1.5">
              <span className={`block text-sm font-medium ${isToday ? "text-(--ink)" : "text-(--soft)"}`}>{isToday ? "Today" : weekday}</span>
              <span className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.04em] tabular-nums">{day}</span>
            </p>
            {entries.length === 0 ? (
              <p className="self-center text-[15px] text-(--faint) xl:sr-only">No bookings</p>
            ) : (
              <ul className="grid gap-2 self-center sm:grid-cols-2 xl:grid-cols-1">
                {entries.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={href(b)}
                      className={`block rounded-(--r-sm) px-3 py-2.5 text-sm leading-snug transition-colors focus-visible:outline-3 focus-visible:outline-(--ink) ${
                        b.status === "REQUESTED" ? "bg-(--warn-bg)" : isToday ? "bg-(--surface)" : "bg-(--raise)"
                      }`}
                    >
                      <span className="sr-only">{weekday} {day}, </span>
                      <span className="block font-semibold text-(--soft) tabular-nums">{b.startTime}</span>
                      <b className="block truncate text-[15px] font-semibold">{b.guestName}</b>
                      {/* A stay shows on the day it starts. */}
                      <span className="block text-(--soft)">{b.stay ? nights(b.stay.nights) : guests(b.partySize)}</span>
                      {b.status !== "CONFIRMED" && <span className={`block font-semibold ${b.status === "REQUESTED" ? "text-(--warn)" : "text-(--soft)"}`}>{b.statusLabel}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

import { Fragment } from "react";
import Link from "next/link";
import type { BookingCalendar, BookingListItem } from "@/lib/api/bookings";
import { bookingHref, guests, nights, statusCardClass } from "./status";

const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

// "2026-10-07" → "Wed 7"
function dayLabel(date: string) {
  return { weekday: weekdayFormat.format(new Date(`${date}T00:00:00Z`)), day: Number(date.slice(8)) };
}

// Rows are six-hour bands labelled by their start ("12:00" holds 12:00–17:59), as the design
// groups 12:30 and 13:00 under 12:00. Only bands with a booking that week are shown.
const band = (b: BookingListItem) => Math.floor(Number(b.startTime.slice(0, 2)) / 6) * 6;
const bandLabel = (start: number) => `${String(start).padStart(2, "0")}:00`;

export function WeekCalendar({ days, bookings }: { days: BookingCalendar["days"]; bookings: BookingListItem[] }) {
  // The API sorts by date, then time.
  const byDay = (date: string) => bookings.filter((b) => b.date === date);
  const bands = [...new Set(bookings.map(band))].sort((a, b) => a - b);

  return (
    <>
      {/* From xl: the week as a grid of days by time band. */}
      <div className="hidden overflow-hidden rounded-md border border-line xl:grid xl:grid-cols-[72px_repeat(7,minmax(0,1fr))]">
        <div className="bg-subtle" />
        {days.map(({ date, isToday }) => {
          const { weekday, day } = dayLabel(date);
          return (
            <div key={date} className={`border-l border-line px-3 py-4 ${isToday ? "bg-brand-soft/60 text-brand" : ""}`}>
              <span className={`text-[13px] ${isToday ? "" : "text-muted"}`}>{weekday}</span>{" "}
              <span className="text-[17px] font-semibold">{day}</span>
            </div>
          );
        })}

        {bands.length === 0 && (
          <p className="col-span-8 border-t border-line px-4 py-8 text-center text-[15px] text-muted">
            No bookings this week.
          </p>
        )}
        {bands.map((start) => (
          <Fragment key={start}>
            <div className="border-t border-line bg-subtle px-3 py-4 text-[13px] text-muted">{bandLabel(start)}</div>
            {days.map(({ date, isToday }) => (
              <div
                key={date}
                className={`flex min-h-25 flex-col gap-2 border-t border-l border-line p-1.5 ${
                  isToday ? "bg-brand-soft/60" : ""
                }`}
              >
                {byDay(date)
                  .filter((b) => band(b) === start)
                  .map((b) => (
                    <Entry key={b.id} booking={b} />
                  ))}
              </div>
            ))}
          </Fragment>
        ))}
      </div>

      {/* Below xl seven columns don't fit, so the week is a list of days. */}
      <ul className="flex flex-col divide-y divide-line rounded-md border border-line xl:hidden">
        {days.map(({ date, isToday }) => {
          const { weekday, day } = dayLabel(date);
          const entries = byDay(date);
          return (
            <li key={date} className={`grid grid-cols-[56px_1fr] gap-3 p-3 ${isToday ? "bg-brand-soft/60" : ""}`}>
              <p className={isToday ? "text-brand" : ""}>
                <span className={`block text-[13px] ${isToday ? "" : "text-muted"}`}>{weekday}</span>
                <span className="text-[17px] font-semibold">{day}</span>
              </p>
              {entries.length === 0 ? (
                <p className="self-center text-sm text-muted">No bookings</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {entries.map((b) => (
                    <Entry key={b.id} booking={b} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Entry({ booking }: { booking: BookingListItem }) {
  const { weekday, day } = dayLabel(booking.date);
  return (
    <Link
      href={bookingHref(booking)}
      className={`block rounded-md px-2 py-1.5 text-[13px] leading-snug hover:ring-1 hover:ring-line ${statusCardClass[booking.status]}`}
    >
      <span className="sr-only">
        {weekday} {day},{" "}
      </span>
      {/* A stay shows on its check-in day. */}
      {booking.stay ? `Check-in, ${nights(booking.stay.nights)}` : booking.startTime} · {booking.guestName}
      <br />
      {guests(booking.partySize)} · {booking.statusLabel}
    </Link>
  );
}

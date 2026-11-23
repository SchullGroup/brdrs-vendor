"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { formatDateRange, formatShortDate, formatTime, lagosDay } from "@/lib/format";
import { bookingStatusLabel } from "@/lib/labels";
import { lagosDate, selectCurrentBranch, useVendorStore, type Booking, type BookingStatus } from "@/store/vendor-store";
import { bookingHref, guests, statusTextClass } from "./status";
import { WeekCalendar } from "./week-calendar";

type When = "today" | "upcoming" | "past";

const whenLabel: Record<When, string> = { today: "Today", upcoming: "Upcoming", past: "Past" };
const listTitle: Record<When, string> = {
  today: "Today's bookings",
  upcoming: "Upcoming bookings",
  past: "Past bookings",
};

const actionLabel: Partial<Record<BookingStatus, string>> = {
  requested: "Review request",
  group_request: "Review group",
};

const statuses = Object.keys(bookingStatusLabel) as BookingStatus[];

// The seven ISO dates, Monday first, of the week `offset` weeks from this one (Africa/Lagos).
function weekDays(offset: number) {
  const weekday = new Date(`${lagosDate(0)}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const monday = -((weekday + 6) % 7) + offset * 7;
  return Array.from({ length: 7 }, (_, i) => lagosDate(monday + i));
}

// The list shows the shown week, cut to today, from today on, or before today.
// Today ignores the week. null = nothing in the week matches.
function listRange(when: When, week: string[]) {
  const today = lagosDate(0);
  if (when === "today") return { from: today, to: today };
  const from = when === "upcoming" && today > week[0] ? today : week[0];
  const yesterday = lagosDate(-1);
  const to = when === "past" && yesterday < week[6] ? yesterday : week[6];
  return from <= to ? { from, to } : null;
}

export function Bookings() {
  const branch = useVendorStore(selectCurrentBranch);
  const all = useVendorStore((s) => s.bookings);
  const [weekOffset, setWeekOffset] = useState(0);
  const [when, setWhen] = useState<When>("upcoming");

  const today = lagosDate(0);
  const week = weekDays(weekOffset);
  const bookings = all.filter((b) => b.branchId === branch?.id);
  // Declined bookings have no table, so they're left off the calendar.
  const inWeek = bookings.filter(
    (b) => b.status !== "declined" && lagosDay(b.startsAt) >= week[0] && lagosDay(b.startsAt) <= week[6],
  );

  function pick(next: When) {
    setWhen(next);
    if (next === "today") setWeekOffset(0);
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Bookings</h1>
        <Link
          href="/bookings/availability"
          className="rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle"
        >
          Manage availability
        </Link>
      </div>

      <section aria-label="Week calendar" className="mt-6 rounded-lg border border-line bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show bookings" className="flex gap-2">
            {(Object.keys(whenLabel) as When[]).map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={when === w}
                onClick={() => pick(w)}
                className={`rounded-md border px-4 py-2 text-[15px] ${
                  when === w ? "border-brand bg-brand-soft font-medium text-brand" : "border-line hover:bg-subtle"
                }`}
              >
                {whenLabel[w]}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <div className="flex items-center rounded-md border border-line">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeekOffset((n) => n - 1)}
                className="rounded-l-md p-2.5 hover:bg-subtle"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <p aria-live="polite" className="px-1 text-[15px] font-medium whitespace-nowrap">
                {formatDateRange(week[0], week[6])}
              </p>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeekOffset((n) => n + 1)}
                className="rounded-r-md p-2.5 hover:bg-subtle"
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
            {/* Only the week view is built; the design's view switcher stays disabled. */}
            <button
              type="button"
              disabled
              className="hidden rounded-md border border-line px-4 py-2 text-[15px] font-medium disabled:cursor-not-allowed sm:block"
            >
              Week
            </button>
          </div>
        </div>

        <div className="mt-5">
          <WeekCalendar days={week} today={today} bookings={inWeek} />
        </div>
      </section>

      <BookingsList when={when} range={listRange(when, week)} bookings={bookings} branchName={branch?.name ?? ""} />
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

function BookingsList({
  when,
  range,
  bookings,
  branchName,
}: {
  when: When;
  range: { from: string; to: string } | null;
  bookings: Booking[];
  branchName: string;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<BookingStatus | "all">("all");

  const q = query.trim().toLowerCase();
  const rows = range
    ? bookings
        .filter((b) => lagosDay(b.startsAt) >= range.from && lagosDay(b.startsAt) <= range.to)
        .filter((b) => status === "all" || b.status === status)
        .filter((b) => !q || b.id.toLowerCase().includes(q) || b.name.toLowerCase().includes(q))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    : [];
  const filtered = q !== "" || status !== "all";

  return (
    <section className="mt-6 rounded-lg border border-line bg-white p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{listTitle[when]}</h2>
        <p className="text-[15px] font-medium whitespace-nowrap text-brand">
          {rows.length} {rows.length === 1 ? "booking" : "bookings"}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            aria-label="Search customer or booking"
            placeholder="Search customer or booking"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-line bg-white pr-3 pl-9 text-[15px]"
          />
        </div>
        {/* Date and branch follow the calendar and the current branch, so they're labels, not controls. */}
        {range && (
          <p className="flex h-10 items-center rounded-md bg-subtle px-4 text-[15px] font-medium">
            Date: {formatDateRange(range.from, range.to)}
          </p>
        )}
        <div className="relative">
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as BookingStatus | "all")}
            className="h-10 appearance-none rounded-md border border-line bg-white pr-9 pl-4 text-[15px] font-medium"
          >
            <option value="all">Status: All</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                Status: {bookingStatusLabel[s]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </div>
        <p className="flex h-10 items-center rounded-md bg-subtle px-4 text-[15px] font-medium">Branch: {branchName}</p>
      </div>

      {rows.length === 0 ? (
        <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
          {filtered
            ? "No bookings match your search."
            : when === "today"
              ? "No bookings today."
              : `No ${when} bookings this week.`}
        </p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className={headCell}>Booking / customer</th>
                <th className={headCell}>Date &amp; time</th>
                <th className={headCell}>Guests</th>
                <th className={headCell}>Status</th>
                <th className={headCell}>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {rows.map((b) => (
                <tr
                  key={b.id}
                  className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                >
                  <td className={`col-span-2 font-medium md:font-normal ${cell}`}>
                    <span className="whitespace-nowrap">{b.id}</span> · {b.name}
                  </td>
                  <td className={`whitespace-nowrap ${cell}`}>
                    {formatShortDate(b.startsAt)} · {formatTime(b.startsAt)}
                  </td>
                  <td className={`text-right md:text-left ${cell}`}>
                    {b.partySize}
                    {/* No column header on the card, so say what the number is. */}
                    <span className="md:hidden"> {b.partySize === 1 ? "guest" : "guests"}</span>
                  </td>
                  <td className={`text-sm ${statusTextClass[b.status]} ${cell}`}>{bookingStatusLabel[b.status]}</td>
                  <td className={`text-right md:text-left ${cell}`}>
                    <Link href={bookingHref(b.id)} className="whitespace-nowrap hover:text-brand">
                      {actionLabel[b.status] ?? "View booking"}
                      <span className="sr-only">
                        {" "}
                        {b.id}, {b.name}, {guests(b.partySize)}
                      </span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

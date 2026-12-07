"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useBookingCalendar, useBookingList, type BookingStatus, type BookingType } from "@/lib/api/bookings";
import { errorMessage } from "@/lib/api/client";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDateRange, formatShortDate, formatShortDateRange } from "@/lib/format";
import { addDays, bookingHref, guests, nights, statusTextClass } from "./status";
import { WeekCalendar } from "./week-calendar";

type When = "today" | "upcoming" | "past";

const whenLabel: Record<When, string> = { today: "Today", upcoming: "Upcoming", past: "Past" };
const listTitle: Record<When, string> = {
  today: "Today's bookings",
  upcoming: "Upcoming bookings",
  past: "Past bookings",
};

// "Requested" and "Group request" are both REQUESTED, told apart by type.
const statusFilters: Record<string, { label: string; status: BookingStatus; type?: BookingType }> = {
  requested: { label: "Requested", status: "REQUESTED", type: "INDIVIDUAL" },
  group_request: { label: "Group request", status: "REQUESTED", type: "GROUP" },
  confirmed: { label: "Confirmed", status: "CONFIRMED" },
  completed: { label: "Completed", status: "COMPLETED" },
  no_show: { label: "No-show", status: "NO_SHOW" },
  declined: { label: "Declined", status: "DECLINED" },
  cancelled: { label: "Cancelled", status: "CANCELLED" },
};

const pageSize = 50;

// Monday of the week `offset` weeks from the one holding `today`.
function weekStartOf(today: string, offset: number) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(today, -((weekday + 6) % 7) + offset * 7);
}

// The list shows the shown week, cut to today, from today on, or before today.
// Today ignores the week. null = nothing in the week matches.
function listRange(when: When, from: string, to: string, today: string) {
  if (when === "today") return { from: today, to: today };
  const start = when === "upcoming" && today > from ? today : from;
  const yesterday = addDays(today, -1);
  const end = when === "past" && yesterday < to ? yesterday : to;
  return start <= end ? { from: start, to: end } : null;
}

export function Bookings() {
  const { today } = useMe();
  const branch = useCurrentBranch();
  const [weekOffset, setWeekOffset] = useState(0);
  const [when, setWhen] = useState<When>("upcoming");

  const weekStart = weekStartOf(today, weekOffset);
  const weekEnd = addDays(weekStart, 6);
  const calendar = useBookingCalendar(branch?.id, weekStart);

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
                {formatDateRange(weekStart, weekEnd)}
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
          {calendar.isError ? (
            <LoadError error={calendar.error} what="the calendar" retry={() => calendar.refetch()} />
          ) : calendar.data ? (
            <WeekCalendar days={calendar.data.days} bookings={calendar.data.items} />
          ) : (
            <p role="status" className="rounded-md border border-line px-4 py-8 text-center text-[15px] text-muted">
              Loading the week…
            </p>
          )}
        </div>
      </section>

      <BookingsList
        when={when}
        range={listRange(when, weekStart, weekEnd, today)}
        branchId={branch?.id}
        branchName={branch?.name ?? ""}
      />
    </>
  );
}

function LoadError({ error, what, retry }: { error: unknown; what: string; retry: () => void }) {
  return (
    <div role="alert" className="rounded-md border border-line p-4">
      <p className="text-[15px]">{errorMessage(error, `We couldn't load ${what}.`)}</p>
      <button
        type="button"
        onClick={retry}
        className="mt-4 rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle"
      >
        Try again
      </button>
    </div>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
const pagerButton =
  "rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";

function BookingsList({
  when,
  range,
  branchId,
  branchName,
}: {
  when: When;
  range: { from: string; to: string } | null;
  branchId: string | undefined;
  branchName: string;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [statusKey, setStatusKey] = useState("all");

  // Search once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Back to page 1 whenever what's listed changes.
  const filterKey = JSON.stringify([range, search, statusKey, branchId]);
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;

  const filter = statusFilters[statusKey];
  const list = useBookingList(
    range && {
      branchId,
      from: range.from,
      to: range.to,
      status: filter?.status,
      type: filter?.type,
      search: search || undefined,
      page,
      limit: pageSize,
    },
  );

  const rows = range ? (list.data?.bookings ?? []) : [];
  const pagination = range ? list.data?.pagination : undefined;
  const count = pagination?.total ?? 0;
  const filtered = search !== "" || statusKey !== "all";

  return (
    <section className="mt-6 rounded-lg border border-line bg-white p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{listTitle[when]}</h2>
        {(list.data || !range) && (
          <p className="text-[15px] font-medium whitespace-nowrap text-brand">
            {count} {count === 1 ? "booking" : "bookings"}
          </p>
        )}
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
            value={statusKey}
            onChange={(e) => setStatusKey(e.target.value)}
            className="h-10 appearance-none rounded-md border border-line bg-white pr-9 pl-4 text-[15px] font-medium"
          >
            <option value="all">Status: All</option>
            {Object.entries(statusFilters).map(([key, { label }]) => (
              <option key={key} value={key}>
                Status: {label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </div>
        <p className="flex h-10 items-center rounded-md bg-subtle px-4 text-[15px] font-medium">Branch: {branchName}</p>
      </div>

      {range && list.isError ? (
        <div className="mt-5">
          <LoadError error={list.error} what="bookings" retry={() => list.refetch()} />
        </div>
      ) : range && !list.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading bookings…
        </p>
      ) : rows.length === 0 ? (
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
                    <span className="whitespace-nowrap">{b.reference}</span> · {b.guestName}
                  </td>
                  <td className={`whitespace-nowrap ${cell}`}>
                    {b.stay
                      ? `${formatShortDateRange(b.stay.checkInDate, b.stay.checkOutDate)} · ${nights(b.stay.nights)}`
                      : `${formatShortDate(b.date)} · ${b.startTime}`}
                  </td>
                  <td className={`text-right md:text-left ${cell}`}>
                    {b.partySize}
                    {/* No column header on the card, so say what the number is. */}
                    <span className="md:hidden"> {b.partySize === 1 ? "guest" : "guests"}</span>
                  </td>
                  <td className={`text-sm ${statusTextClass[b.status]} ${cell}`}>{b.statusLabel}</td>
                  <td className={`text-right md:text-left ${cell}`}>
                    <Link href={bookingHref(b)} className="whitespace-nowrap hover:text-brand">
                      {b.actionLabel}
                      <span className="sr-only">
                        {" "}
                        {b.reference}, {b.guestName}, {guests(b.partySize)}
                      </span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <nav aria-label="Bookings pages" className="mt-5 flex items-center justify-end gap-3">
          <p className="text-[15px] text-muted">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPaging({ key: filterKey, page: page - 1 })}
            className={pagerButton}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPaging({ key: filterKey, page: page + 1 })}
            className={pagerButton}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}

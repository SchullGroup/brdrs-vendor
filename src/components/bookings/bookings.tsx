"use client";

import { useEffect, useState } from "react";
import { Group, Loaded, Pager, PillSelect, Stepper } from "@/components/parts";
import { Btn, Empty, Page, Pills, SearchBox, Status, Table } from "@/kit/kit";
import { useBookingCalendar, useBookingList, type BookingListItem, type BookingStatus, type BookingType } from "@/lib/api/bookings";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDateRange, formatLongDate } from "@/lib/format";
import { isOrder, useGroup, useOrders } from "./booking-actions";
import { addDays, bookingHref, bookingTone, guests, nights, rooms } from "./status";
import { WeekCalendar } from "./week-calendar";

type When = "today" | "upcoming" | "past";

const whenLabel: Record<When, string> = { today: "Today", upcoming: "Upcoming", past: "Past" };
const listTitle: Record<When, string> = {
  today: "Today’s bookings",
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

// How many weeks the week holding `day` is from this one.
const weeksFrom = (today: string, day: string) => Math.round((Date.parse(weekStartOf(day, 0)) - Date.parse(weekStartOf(today, 0))) / 604_800_000);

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
  // A week that has gone only has past bookings, and one still to come has none, so the list follows.
  function goTo(offset: number) {
    setWeekOffset(offset);
    if (offset < 0) setWhen("past");
    else if (offset > 0) setWhen("upcoming");
  }

  return (
    <Page title="Bookings" intro={branch && `Everyone who has booked ${branch.name}, a week at a time.`} actions={<Btn kind="soft" to="/bookings/availability">Manage availability</Btn>}>
      <section aria-label="This week" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pills label="Show bookings" value={when} onPick={pick} items={(Object.keys(whenLabel) as When[]).map((id) => ({ id, name: whenLabel[id] }))} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 items-center gap-2.5 rounded-full bg-(--surface) px-4 text-[14.5px] font-semibold focus-within:outline-3 focus-within:outline-(--ink)">Go to<input type="date" aria-label="Go to a date" className="min-h-11 cursor-pointer bg-transparent text-base font-normal text-(--soft) outline-0" value="" onChange={(e) => e.target.value && goTo(weeksFrom(today, e.target.value))} /></label>
            <Stepper back={() => goTo(weekOffset - 1)} on={() => goTo(weekOffset + 1)} backLabel="Previous week" onLabel="Next week">
              {formatDateRange(weekStart, weekEnd)}
            </Stepper>
          </div>
        </div>
        <Loaded query={calendar} what="the week">{(week) => <WeekCalendar days={week.days} bookings={week.items} />}</Loaded>
      </section>

      <BookingsList when={when} range={listRange(when, weekStart, weekEnd, today)} branchId={branch?.id} />
    </Page>
  );
}

// "Fri 15 Jan 2027, 3 nights" for a stay, "Thu 31 Dec 2026 at 20:30" for the rest.
const whenOf = (b: BookingListItem) => (b.stay ? { day: formatLongDate(b.stay.checkInDate), note: nights(b.stay.nights) } : { day: formatLongDate(b.date), note: b.startTime });

function BookingsList({ when, range, branchId }: { when: When; range: { from: string; to: string } | null; branchId: string | undefined }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [statusKey, setStatusKey] = useState("all"), group = useGroup(), orders = useOrders();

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
  // A search looks at every date: someone asking about a booking rarely knows which week it is in.
  const wide = search !== "";
  const list = useBookingList(
    !range && !wide ? null : {
      branchId,
      from: wide ? undefined : range?.from,
      to: wide ? undefined : range?.to,
      status: filter?.status,
      type: filter?.type,
      search: search || undefined,
      page,
      limit: pageSize,
    },
  );
  const filtered = search !== "" || statusKey !== "all";
  const count = range || wide ? list.data?.pagination.total : 0;

  const empty = filtered ? (
    <Empty title="No bookings match" actions={<Btn kind="soft" onClick={() => { setQuery(""); setStatusKey("all"); }}>Show everything</Btn>}>
      {wide ? "Try another name, booking number or status." : "Try another status, or look at another week."}
    </Empty>
  ) : (
    <Empty mood="waiting" title={when === "today" ? "No bookings today" : when === "past" ? "Nothing before today" : "Nothing left this week"}>
      Use the arrows above to look at another week.
    </Empty>
  );

  return (
    <Group title={wide ? (count === undefined ? "Searching" : `${count === 1 ? "1 booking" : `${count} bookings`} for “${search}”`) : count === undefined ? listTitle[when] : `${listTitle[when]} (${count})`} note={wide ? "Every date, past and to come." : range && (range.from === range.to ? formatLongDate(range.from) : formatDateRange(range.from, range.to))}>
      <div className="k-bar mb-4">
        <SearchBox label="Search customer or booking" value={query} onChange={setQuery} />
        <PillSelect label="Status" value={statusKey} onChange={(e) => setStatusKey(e.target.value)}>
          <option value="all">Any status</option>
          {Object.entries(statusFilters).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </PillSelect>
      </div>
      {range || wide ? (
        <Loaded query={list} what="bookings">
          {(data) => (
            <>
              <div className="k-card flush">
                <Table
                  label={listTitle[when]}
                  rows={data.bookings}
                  keyOf={(b) => b.id}
                  to={bookingHref}
                  empty={empty}
                  columns={[
                    { head: "Customer", cell: (b) => <><b>{b.guestName}</b><small>{b.reference}{b.stay ? `. ${rooms(b.stay)}` : b.title && `. ${isOrder(b) ? (b.option ?? b.title) : b.title}`}</small></> },
                    { head: "When", cell: (b) => <span>{whenOf(b).day}{!isOrder(b) && <small>{whenOf(b).note}</small>}</span> },
                    ...(orders ? [] : [{ head: group.replace(/^./, (c) => c.toUpperCase()), cell: (b: BookingListItem) => !isOrder(b) && guests(b.partySize, group) }]),
                    { head: "Status", cell: (b) => <Status tone={bookingTone[b.status]}>{b.statusLabel}</Status> },
                    { head: "Next", end: true, cell: (b) => <Btn small kind={b.actionLabel.startsWith("Review") ? "fill" : "soft"} to={bookingHref(b)}>{b.actionLabel}<span className="sr-only"> {b.reference}, {b.guestName}</span></Btn> },
                  ]}
                />
              </div>
              <Pager label="Bookings pages" page={page} totalPages={data.pagination.totalPages} onPage={(next) => setPaging({ key: filterKey, page: next })} />
            </>
          )}
        </Loaded>
      ) : (
        <div className="k-card flush">{empty}</div>
      )}
    </Group>
  );
}

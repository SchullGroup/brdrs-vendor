"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { X } from "lucide-react";
import { control, Field, inputClass, pickedTimes, Select, TimeList } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Split, Stepper } from "@/components/parts";
import { Editable, ViewOnlyNote } from "@/components/shell/access";
import { unit } from "@/features/selling/listings/calendar-store";
import { isEvent, isOut, placeOf, type Listing } from "@/features/selling/listings/model";
import { titleOf, useListings } from "@/features/selling/listings/store";
import { Btn, Card, Empty, Notice, Page, Table } from "@/kit/kit";
import {
  useAddDateBlock,
  useAvailability,
  useDayCapacity,
  useRoomNight,
  useInventory,
  useBookedDays,
  useDateBlocks,
  useRemoveDateBlock,
  useSaveAvailability,
  useSaveInventory,
  type DateBlock,
  type HotelAvailability,
  type InventoryInput,
  type RestaurantAvailability,
  type TableTypeInput,
  type TourAvailability,
} from "@/lib/api/availability";
import { useListingDay, useListingDays, type ListingDay as DayOfListing } from "@/lib/api/calendar";
import { useListingRows } from "@/lib/api/listings";
import { useCan, useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDateRange, formatLongDate } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { addDays } from "./status";

// Connected, every business sees its listings' own days. In the demo restaurants set service slots and tables;
// hotels rooms per room type; tours departures per package.
export function AvailabilityPage() {
  const type = useMe().vendor.type;
  if (LIVE) return <ListingsPage />;
  return type === "RESTAURANT" ? <RestaurantAvailabilityPage /> : <InventoryPage type={type === "HOTEL" ? "HOTEL" : "TOUR"} />;
}

const SHOWN = 6; // listings before "Show all", as each one is a request

/** One day of everything the branch sells, and the dates the whole branch is closed. Times, rooms and prices are changed on each listing. */
function ListingsPage() {
  const { today, branches } = useMe();
  const branch = useCurrentBranch();
  const rows = useListingRows();
  const blocks = useDateBlocks(branch?.id);
  const [offset, setOffset] = useState(0);
  const [all, setAll] = useState(false);
  // One without a branch belongs to the main one.
  const main = branches.find((b) => b.isMain)?.id;
  const listings = useListings().filter((l) => isOut(l) && (l.facts?.branch ?? main) === branch?.id);
  const events = listings.filter((l) => isEvent(l) && l.date >= today);
  const daily = listings.filter((l) => !isEvent(l));
  const date = addDays(today, offset);

  return (
    <Page title="Availability" intro="How full each day is, and the days you’re closed.">
      <ViewOnlyNote area="LISTING" min="EDIT" />
      <Loaded query={rows} what="your availability">
        {() => (
          <Split
            aside={
              <Loaded query={blocks} what="your closed dates">
                {(list) => (
                  <Editable area="LISTING" min="EDIT">
                    <BlockDates branchId={branch?.id} blocks={list} />
                  </Editable>
                )}
              </Loaded>
            }
          >
            {!daily.length && !events.length && (
              <Empty title="Nothing on sale yet" actions={<Btn to="/listings">Go to listings</Btn>}>
                Once a listing is live, this shows how full it is each day.
              </Empty>
            )}
            {daily.length > 0 && (
              <section aria-label="One day" className="grid gap-5">
                <div className="k-card-head mb-0!">
                  <h2>{offset === 0 ? "Today" : formatLongDate(date)}</h2>
                  <Stepper back={() => setOffset((n) => n - 1)} on={() => setOffset((n) => n + 1)} backLabel="Previous day" onLabel="Next day">{formatLongDate(date)}</Stepper>
                </div>
                {daily.slice(0, all ? undefined : SHOWN).map((l) => <ListingDay key={l.id} l={l} date={date} />)}
                {!all && daily.length > SHOWN && <Btn kind="soft" className="justify-self-start" onClick={() => setAll(true)}>Show all {daily.length}</Btn>}
              </section>
            )}
            {events.length > 0 && (
              <section aria-label="Your events" className="grid gap-5">
                <div className="k-card-head mb-0!"><h2>Your events</h2></div>
                {events.map((l) => <EventDay key={l.id} l={l} />)}
              </section>
            )}
          </Split>
        )}
      </Loaded>
    </Page>
  );
}

type Part = { key: string; name: string; booked: number; of: number; closed: boolean };
const sum = (all: number[]) => all.reduce((n, x) => n + x, 0);

/** One listing on one day: each room for a stay, each start time for a trip or a restaurant. */
function ListingDay({ l, date }: { l: Listing; date: string }) {
  const day = useListingDay(l.id, date);
  return (
    <Board l={l} date={date} query={day} faded={day.isPlaceholderData}>
      {(d) =>
        d.times.length
          ? d.times.map((t) => ({ key: t.time, name: t.name ? `${t.time}, ${t.name.toLowerCase()}` : t.time, booked: t.booked, of: t.booked + t.left, closed: false }))
          : partsOf(d)
      }
    </Board>
  );
}

function EventDay({ l }: { l: Listing }) {
  const days = useListingDays(l.id, l.date, l.date);
  return <Board l={l} date={l.date} query={{ ...days, data: days.data?.days[0] }} when={formatLongDate(l.date)}>{partsOf}</Board>;
}
const partsOf = (d: DayOfListing) => d.options.map((o): Part => ({ key: o.id, name: o.name, booked: o.booked, of: o.total ?? 0, closed: o.closed }));

function Board<T extends DayOfListing>({ l, date, query, when, faded = false, children }: { l: Listing; date: string; query: Parameters<typeof Loaded<T>>[0]["query"]; when?: string; faded?: boolean; children: (day: T) => Part[] }) {
  const can = useCan()("LISTING", "EDIT");
  const gone = date < useMe().today, past = gone || !!query.data?.past;
  return (
    <section aria-label={titleOf(l)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-lg font-semibold">{titleOf(l)}<span className="block text-[15px] font-normal text-(--soft)">{when ?? placeOf(l)}</span></h3>
        <Btn small kind="soft" to={`/listings/calendar?id=${l.id}${past ? "" : `&day=${date}`}`}>{can && !past ? "Change this day" : "Open calendar"}<span className="sr-only"> for {titleOf(l)}</span></Btn>
      </div>
      <Loaded query={query} what="this day">
        {(d) => {
          const parts = children(d);
          const of = sum(parts.map((p) => p.of));
          const shut = !past && (!d.open || (parts.length > 0 && parts.every((p) => p.closed)));
          if (past && !gone)
            return <Card><p className="font-semibold">It’s already the next day there</p></Card>;
          if (!d.booked && (shut || d.why === "Not running"))
            return (
              <Card className={faded ? "opacity-60" : ""}>
                <p className="font-semibold">{d.why === "Not running" ? "Doesn’t run on this day" : "Closed"}</p>
                {d.why && d.why !== "Not running" && d.why !== "Closed" && <p className="mt-1 text-(--soft)">{d.why}</p>}
              </Card>
            );
          // Its stock isn't by the day.
          if (l.kind === "shop")
            return <Card className={faded ? "opacity-60" : ""}><p className="font-semibold">{gone ? "This day has gone" : "Open for orders"}</p></Card>;
          return (
            <DayBoard free={Math.max(0, of - sum(parts.map((p) => p.booked)))} of={of} what={isEvent(l) ? "tickets" : unit(l, 2)} note={d.season && `${d.season} price.`} closed={shut} faded={faded}>
              {parts.map((p) => <Fill key={p.key} name={p.name} booked={p.booked} of={p.of} left={`${Math.max(0, p.of - p.booked)} of ${p.of} left`} blocked={shut || p.closed} />)}
            </DayBoard>
          );
        }}
      </Loaded>
    </section>
  );
}

function RestaurantAvailabilityPage() {
  const branchId = useCurrentBranch()?.id;
  const availability = useAvailability(branchId);
  const save = useSaveAvailability(branchId);
  // Bumped on Save, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <Page title="Availability" intro="When guests can book a table, and how many you can take.">
      <ViewOnlyNote area="LISTING" min="EDIT" />
      <Loaded query={availability} what="your availability">
        {(data) => (
          <Split aside={<Editable area="LISTING" min="EDIT"><BlockDates branchId={branchId} blocks={data.blocks} /></Editable>}>
            <DayCapacity branchId={branchId} note={data.note} />
            <Editable area="LISTING" min="EDIT">
              <CapacityForm
                key={resets}
                availability={data}
                onEdit={() => setSaved(false)}
                saving={<SaveRow busy={save.isPending} saved={saved} error={save.error} />}
                onSubmit={async (values) => {
                  setSaved(false);
                  try {
                    await save.mutateAsync(values);
                  } catch {
                    return; // shown beside the Save button
                  }
                  setResets((n) => n + 1);
                  setSaved(true);
                }}
              />
            </Editable>
          </Split>
        )}
      </Loaded>
    </Page>
  );
}

// The capacity form saves with its button; blocked dates save as soon as they're added.
function SaveRow({ busy, saved, error }: { busy: boolean; saved: boolean; error: unknown }) {
  return (
    <div className="mt-6 grid gap-3">
      <Failed error={error} fallback="We couldn’t save your availability. Try again." />
      <div className="k-acts">
        <Btn type="submit" busy={busy}>Save changes</Btn>
        <p role="status" className="self-center font-semibold text-(--good) empty:hidden">{saved && "Saved"}</p>
      </div>
    </div>
  );
}

/** How full something is on one day: a name, a bar and what's left. */
function Fill({ name, booked, of, left, blocked }: { name: string; booked: number; of: number; left: string; blocked: boolean }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-2.5 py-4">
      <span className="font-semibold">{name}</span>
      <span className={`text-[15px] tabular-nums ${blocked ? "font-semibold text-(--warn)" : "text-(--soft)"}`}>{blocked ? "Closed" : left}</span>
      <span className="col-span-2 h-2 overflow-hidden rounded-full bg-(--line)" role="img" aria-label={`${booked} of ${of} booked`}>
        <i className={`block h-full origin-left rounded-full transition-transform duration-300 ease-out ${blocked ? "bg-(--warn)" : "bg-(--ink)"}`} style={{ transform: `scaleX(${blocked ? 1 : of ? Math.min(1, booked / of) : 0})` }} />
      </span>
    </li>
  );
}

/** The free places as one big number, with the parts under it. */
const DayBoard = ({ free, of, what, note, closed, faded, children }: { free: number; of: number; closed: boolean; what: string; note: string; faded: boolean; children: React.ReactNode }) => (
  <Card className={faded ? "opacity-60" : ""}>
    <p className="flex flex-wrap items-end gap-x-3 gap-y-1">
      <b className="font-display text-[clamp(56px,7vw,84px)] leading-[0.85] font-extrabold tracking-[-0.055em] tabular-nums">{closed ? "Closed" : free}</b>
      {!closed && <span className="font-display text-xl leading-tight font-bold tracking-[-0.02em]">of {of} {of === 1 ? what.replace(/s$/, "") : what} free</span>}
    </p>
    <ul className="mt-5 divide-y divide-(--line)">{children}</ul>
    {note && <p className="mt-3 text-[15px] text-(--soft)">{note}</p>}
  </Card>
);

const durations = [60, 90, 120, 150, 180];
const maxSlots = 24; // per service


// A table type being edited; `key` keeps React's rows stable for types not saved yet.
type TableRow = { key: string; id?: string; name: string; count: string; seats: string };

type Values = {
  capacity: string;
  duration: number;
  lunch: string[]; // "HH:mm", "" for one not picked yet
  dinner: string[];
  tables: TableRow[] | null; // null = not editing the table inventory
};

type Errors = Partial<Record<"capacity" | "slots" | "tables", string>>;

const isCount = (text: string, max: number) => /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= max;

// Which parts of a table row are wrong.
const rowProblems = (row: TableRow) => ({
  name: !row.name.trim() || row.name.trim().length > 60,
  count: !isCount(row.count, 500),
  seats: !isCount(row.seats, 100),
});

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!isCount(v.capacity, 5000)) errors.capacity = "Enter between 1 and 5,000 guests.";
  if (pickedTimes(v.lunch).length === 0 && pickedTimes(v.dinner).length === 0)
    errors.slots = "Add at least one lunch or dinner slot.";
  if (v.tables?.some((row) => Object.values(rowProblems(row)).some(Boolean)))
    errors.tables = "Give each table type a name, 1 to 500 tables and 1 to 100 seats each.";
  return errors;
}

function CapacityForm({
  availability,
  onEdit,
  onSubmit,
  saving,
}: {
  availability: RestaurantAvailability;
  onEdit: () => void;
  saving: React.ReactNode;
  onSubmit: (values: {
    settings: { guestsPerSlot: number; reservationDurationMinutes: number; lunchSlots: string[]; dinnerSlots: string[] };
    tableTypes: TableTypeInput[] | null;
  }) => void;
}) {
  const { settings, tableTypes } = availability;
  const [values, setValues] = useState<Values>(() => ({
    capacity: String(settings.guestsPerSlot),
    duration: settings.reservationDurationMinutes,
    lunch: settings.lunchSlots,
    dinner: settings.dinnerSlots,
    tables: null,
  }));
  const [errors, setErrors] = useState<Errors>({});

  const change = (patch: Partial<Values>) => {
    setValues((v) => ({ ...v, ...patch }));
    onEdit();
  };

  const rows = values.tables;
  const editRow = (key: string, patch: Partial<TableRow>) =>
    change({ tables: rows?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? null });
  const blankRow = (): TableRow => ({ key: crypto.randomUUID(), name: "", count: "", seats: "" });
  function startEditing() {
    const current = tableTypes.map((t) => ({
      key: t.id,
      id: t.id,
      name: t.name,
      count: String(t.tableCount),
      seats: String(t.seatsEach),
    }));
    change({ tables: current.length > 0 ? current : [blankRow()] });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(values);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    onSubmit({
      settings: {
        guestsPerSlot: Number(values.capacity),
        reservationDurationMinutes: values.duration,
        lunchSlots: pickedTimes(values.lunch),
        dinnerSlots: pickedTimes(values.dinner),
      },
      tableTypes:
        rows?.map((r) => ({ id: r.id, name: r.name.trim(), tableCount: Number(r.count), seatsEach: Number(r.seats) })) ??
        null,
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <Group id="service-capacity" title="Tables and times" note="These are what guests can pick from when they book.">
        <div className="k-form gap-6">
          <div className="k-two">
            <Field id="capacity" label="Guests at each time" error={errors.capacity}>
              <input
                {...control("capacity", errors.capacity)}
                inputMode="numeric"
                className={inputClass}
                value={values.capacity}
                onChange={(e) => change({ capacity: e.target.value })}
              />
            </Field>
            <Field id="duration" label="How long they have the table">
              <Select id="duration" value={values.duration} onChange={(e) => change({ duration: Number(e.target.value) })}>
                {[...new Set([...durations, values.duration])]
                  .sort((a, b) => a - b)
                  .map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          {(["lunch", "dinner"] as const).map((service) => (
            <fieldset key={service}>
              <legend className="k-legend mb-2.5">{service === "lunch" ? "Lunch times" : "Dinner times"}</legend>
              <TimeList
                label={service === "lunch" ? "Lunch time" : "Dinner time"}
                times={values[service]}
                onChange={(times) => change({ [service]: times })}
                max={maxSlots}
                invalid={!!errors.slots}
                describedBy={errors.slots ? "slots-error" : undefined}
              />
            </fieldset>
          ))}
          {errors.slots && (
            <p id="slots-error" className="text-sm font-semibold text-(--bad)">
              {errors.slots}
            </p>
          )}

          <div>
            <p className="k-legend mb-2.5">Tables</p>
            {rows ? (
              <TableEditor
                rows={rows}
                showErrors={!!errors.tables}
                onChange={editRow}
                onRemove={(key) => change({ tables: rows.filter((r) => r.key !== key) })}
                onAdd={() => change({ tables: [...rows, blankRow()] })}
              />
            ) : tableTypes.length === 0 ? (
              <p className="text-(--soft)">No tables set up yet.</p>
            ) : (
              <div className="k-card flush">
                <Table
                  label="Your tables"
                  rows={tableTypes}
                  keyOf={(t) => t.id}
                  columns={[
                    { head: "Kind", cell: (t) => <b>{t.name}</b> },
                    { head: "Tables", end: true, cell: (t) => t.tableCount },
                    { head: "Seats each", end: true, cell: (t) => t.seatsEach },
                    { head: "Seats in total", end: true, cell: (t) => t.totalSeats },
                  ]}
                />
              </div>
            )}
            {errors.tables && (
              <p id="tables-error" className="mt-2 text-sm font-semibold text-(--bad)">
                {errors.tables}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              {rows ? (
                <>
                  <Btn
                    small
                    kind="soft"
                    onClick={() => {
                      change({ tables: null });
                      setErrors((e) => ({ ...e, tables: undefined }));
                    }}
                  >
                    Undo table changes
                  </Btn>
                  <p className="text-[15px] text-(--soft)">Nothing changes until you save.</p>
                </>
              ) : (
                <Btn small kind="soft" onClick={startEditing}>{tableTypes.length > 0 ? "Change tables" : "Add tables"}</Btn>
              )}
            </div>
          </div>
        </div>
      </Group>
      {saving}
    </form>
  );
}

const removeButton = "grid size-12.5 cursor-pointer place-items-center rounded-full text-(--soft) focus-visible:outline-3 focus-visible:outline-(--ink) [@media(hover:hover)]:hover:bg-(--raise) [@media(hover:hover)]:hover:text-(--text)";

function TableEditor({
  rows,
  showErrors,
  onChange,
  onRemove,
  onAdd,
}: {
  rows: TableRow[];
  showErrors: boolean;
  onChange: (key: string, patch: Partial<TableRow>) => void;
  onRemove: (key: string) => void;
  onAdd: () => void;
}) {
  const invalidProps = (bad: boolean) =>
    showErrors && bad ? { "aria-invalid": true as const, "aria-describedby": "tables-error" } : {};

  return (
    <div className="grid gap-4">
      {rows.map((row) => {
        const problems = rowProblems(row);
        const total = isCount(row.count, 500) && isCount(row.seats, 100) ? Number(row.count) * Number(row.seats) : null;
        return (
          <div key={row.key} className="k-card grid grid-cols-2 items-end gap-3 p-4! md:grid-cols-[minmax(0,1fr)_110px_110px_auto]">
            <label className="k-field col-span-2 md:col-span-1">
              <span className="k-legend">Kind of table</span>
              <input
                className={inputClass}
                maxLength={60}
                placeholder="Tables for six"
                value={row.name}
                onChange={(e) => onChange(row.key, { name: e.target.value })}
                {...invalidProps(problems.name)}
              />
            </label>
            <label className="k-field">
              <span className="k-legend">Tables</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={row.count}
                onChange={(e) => onChange(row.key, { count: e.target.value })}
                {...invalidProps(problems.count)}
              />
            </label>
            <label className="k-field">
              <span className="k-legend">Seats each</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={row.seats}
                onChange={(e) => onChange(row.key, { seats: e.target.value })}
                {...invalidProps(problems.seats)}
              />
            </label>
            <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1">
              <p className="text-[15px] whitespace-nowrap text-(--soft)">{total === null ? "" : `${total} seats`}</p>
              <button type="button" aria-label={`Remove ${row.name || "this kind of table"}`} onClick={() => onRemove(row.key)} className={removeButton}>
                <X aria-hidden className="size-5" />
              </button>
            </div>
          </div>
        );
      })}
      <div>
        <Btn small kind="soft" onClick={onAdd}>Add a kind of table</Btn>
      </div>
    </div>
  );
}

type BlockErrors = Partial<Record<"from" | "to", string>>;

// Blocks are added and removed straight away; Save changes is for the capacity form.
function BlockDates({ branchId, blocks: allBlocks }: { branchId: string | undefined; blocks: DateBlock[] }) {
  const { today } = useMe();
  const add = useAddDateBlock(branchId);
  const remove = useRemoveDateBlock();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<BlockErrors>({});

  // Blocks that have ended are no longer listed.
  const blocks = allBlocks.filter((b) => b.toDate >= today);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: BlockErrors = {};
    if (!from) found.from = "Pick the first date.";
    if (!to) found.to = "Pick the last date.";
    else if (from && to < from) found.to = "Pick a date on or after the first one.";
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    add.mutate(
      { fromDate: from, toDate: to, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          setFrom("");
          setTo("");
          setReason("");
        },
      },
    );
  }

  return (
    <Group title="Close for a while" note="Nobody can book these dates. Bookings you already have stay.">
      <form noValidate onSubmit={handleSubmit} className="k-form">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="block-from" label="First day" error={errors.from}>
            <input
              {...control("block-from", errors.from)}
              type="date"
              min={today}
              className={inputClass}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field id="block-to" label="Last day" error={errors.to}>
            <input
              {...control("block-to", errors.to)}
              type="date"
              min={from || today}
              className={inputClass}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>
        <Field id="block-reason" label="Reason (optional)" hint="Only your team sees this.">
          <input
            id="block-reason"
            maxLength={200}
            className={inputClass}
            placeholder="Repairs, a private event, a rest"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <Failed error={add.error} fallback="We couldn’t block those dates. Try again." />
        <div>
          <Btn type="submit" kind="soft" busy={add.isPending}>Block these dates</Btn>
        </div>
        {/* Existing bookings in the period stay booked; say how many so the vendor can contact them. */}
        <div role="status" className="empty:hidden">
          {add.data && <Notice tone={add.data.warning ? "warn" : "good"} title="Dates blocked">{add.data.warning}</Notice>}
        </div>
      </form>

      <div className="mt-6 empty:hidden"><Failed error={remove.error} fallback="We couldn’t open those dates again. Try again." /></div>
      {blocks.length > 0 && (
        <ul className="mt-6 divide-y divide-(--line) border-t border-(--line)">
          {blocks.map((b) => {
            const dates = `${formatDateRange(b.fromDate, b.toDate)}${b.startTime ? `, ${b.scope}` : ""}`;
            return (
              <li key={b.id} className="flex items-center gap-4 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block font-semibold">{dates}</b>
                  <span className="block text-[15px] text-(--soft)">{b.reason || "No reason given"}</span>
                </span>
                <Btn small kind="soft" busy={remove.isPending && remove.variables === b.id} onClick={() => remove.mutate(b.id)}>
                  Open again<span className="sr-only">: {dates}</span>
                </Btn>
              </li>
            );
          })}
        </ul>
      )}
    </Group>
  );
}

// Confirmed capacity per slot on one day.
function DayCapacity({ branchId, note }: { branchId: string | undefined; note: string }) {
  const { today } = useMe();
  const [offset, setOffset] = useState(0);
  const date = addDays(today, offset);
  const day = useDayCapacity(branchId, date);

  return (
    <section aria-label="One day">
      <div className="k-card-head">
        <h2>{offset === 0 ? "Today" : formatLongDate(date)}</h2>
        <Stepper back={() => setOffset((n) => n - 1)} on={() => setOffset((n) => n + 1)} backLabel="Previous day" onLabel="Next day">{formatLongDate(date)}</Stepper>
      </div>
      <Loaded query={day} what="this day">
        {({ slots }) => {
          if (slots.length === 0) return <Empty title="No times set up yet">Add your lunch and dinner times below and this shows how full each one is.</Empty>;
          const of = slots.reduce((n, s) => n + s.capacity, 0);
          return (
            <DayBoard free={slots.reduce((n, s) => n + s.available, 0)} of={of} what="seats" note={note} closed={slots.every((s) => s.blocked)} faded={day.isPlaceholderData}>
              {slots.map((s) => <Fill key={s.time} name={s.time} booked={s.booked} of={s.capacity} left={`${s.available} seats left`} blocked={s.blocked} />)}
            </DayBoard>
          );
        }}
      </Loaded>
    </section>
  );
}

// Rooms per room type on one night, like DayCapacity for a restaurant's slots.
function RoomNight({ branchId }: { branchId: string | undefined }) {
  const { today } = useMe();
  const [offset, setOffset] = useState(0);
  const date = addDays(today, offset);
  const night = useRoomNight(branchId, date);

  return (
    <section aria-label="One night">
      <div className="k-card-head">
        <h2>{offset === 0 ? "Tonight" : "That night"}</h2>
        <Stepper back={() => setOffset((n) => n - 1)} on={() => setOffset((n) => n + 1)} backLabel="Previous night" onLabel="Next night">{formatLongDate(date)}</Stepper>
      </div>
      <Loaded query={night} what="this night">
        {(rooms) =>
          rooms.length === 0 ? (
            <Empty title="No rooms yet" actions={<Btn to="/listings">Go to listings</Btn>}>Add a room to your listing and this shows how many are free each night.</Empty>
          ) : (
            <DayBoard
              free={rooms.reduce((n, r) => n + r.available, 0)}
              of={rooms.reduce((n, r) => n + (r.roomsAvailable ?? 0), 0)}
              what="rooms"
              note="Confirmed stays only. A request holds no room until you accept it."
              closed={rooms.every((r) => r.blocked)}
              faded={night.isPlaceholderData}
            >
              {rooms.map((r) => <Fill key={r.offeringId} name={r.name} booked={r.booked} of={r.roomsAvailable ?? 0} left={`${r.available} of ${r.roomsAvailable ?? 0} left`} blocked={r.blocked} />)}
            </DayBoard>
          )
        }
      </Loaded>
    </section>
  );
}

// One room type or tour package being edited. Hotels: rooms available and guests per room (second).
// Tours: guests per departure and departure times (times, "HH:mm", "" for one not picked yet).
type InventoryRow = { offeringId: string; name: string; count: string; second: string; times: string[]; taken: number };

const maxDepartures = 12; // the backend's limit per package

const inventoryCopy = {
  HOTEL: {
    title: "How many rooms you have",
    intro: "Which nights guests can book, and how many rooms you have.",
    count: "Rooms",
    second: "Guests in each",
    empty: "No rooms yet",
    error: "Give each room type 0 to 10,000 rooms and 1 to 100 guests in each.",
  },
  TOUR: {
    title: "Places and start times",
    intro: "When your trips leave, and how many people each one takes.",
    count: "Places on each",
    second: "Leaves at",
    empty: "No trips yet",
    error: "Give each trip 1 to 10,000 places and at least one start time.",
  },
} as const;

function toInventoryRows(data: HotelAvailability | TourAvailability, booked?: Record<string, Record<string, number>>): InventoryRow[] {
  return data.type === "HOTEL"
    ? data.rooms.map((r) => ({
        offeringId: r.offeringId,
        name: r.name,
        count: r.roomsAvailable == null ? "" : String(r.roomsAvailable),
        second: r.maxGuests == null ? "" : String(r.maxGuests),
        times: [],
        taken: r.booked,
      }))
    : data.packages.map((p) => ({
        offeringId: p.offeringId,
        name: p.name,
        count: p.guestsPerSlot == null ? "" : String(p.guestsPerSlot),
        second: "",
        times: p.departureTimes,
        taken: Math.max(0, ...Object.values(booked?.[p.offeringId] ?? {})),
      }));
}

const isWhole = (text: string, min: number, max: number) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;

// Which parts of a row are wrong.
function inventoryProblems(type: "HOTEL" | "TOUR", row: InventoryRow) {
  if (type === "HOTEL") return { count: !isWhole(row.count, 0, 10000), second: !isWhole(row.second, 1, 100) };
  return { count: !isWhole(row.count, 1, 10000), second: pickedTimes(row.times).length === 0 };
}

function toInventoryInput(type: "HOTEL" | "TOUR", rows: InventoryRow[]): InventoryInput {
  return type === "HOTEL"
    ? {
        type,
        rooms: rows.map((r) => ({ offeringId: r.offeringId, roomsAvailable: Number(r.count), maxGuests: Number(r.second) })),
      }
    : {
        type,
        packages: rows.map((r) => ({
          offeringId: r.offeringId,
          guestsPerSlot: Number(r.count),
          departureTimes: pickedTimes(r.times),
        })),
      };
}

function InventoryPage({ type }: { type: "HOTEL" | "TOUR" }) {
  const branchId = useCurrentBranch()?.id;
  const inventory = useInventory(type, branchId);
  const save = useSaveInventory();
  const booked = useBookedDays().data;
  // Bumped on Save, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);
  const words = inventoryCopy[type];
  const rows = inventory.data ? toInventoryRows(inventory.data, booked) : [];

  return (
    <Page title="Availability" intro={words.intro}>
      <ViewOnlyNote area="LISTING" min="EDIT" />
      <Loaded query={inventory} what="your availability">
        {(data) => (
          <Split aside={<Editable area="LISTING" min="EDIT"><BlockDates branchId={branchId} blocks={data.blocks} /></Editable>}>
            {type === "HOTEL" && <RoomNight branchId={branchId} />}
            <Editable area="LISTING" min="EDIT">
              <InventoryForm
                key={resets}
                type={type}
                rows={rows}
                onEdit={() => setSaved(false)}
                saving={<SaveRow busy={save.isPending} saved={saved} error={save.error} />}
                onSubmit={(input) => {
                  setSaved(false);
                  save.mutate(input, {
                    onSuccess: () => {
                      setResets((n) => n + 1);
                      setSaved(true);
                    },
                  });
                }}
              />
            </Editable>
          </Split>
        )}
      </Loaded>
    </Page>
  );
}

function InventoryForm({
  type,
  rows: savedRows,
  onEdit,
  onSubmit,
  saving,
}: {
  type: "HOTEL" | "TOUR";
  rows: InventoryRow[];
  onEdit: () => void;
  saving: React.ReactNode;
  onSubmit: (input: InventoryInput) => void;
}) {
  const words = inventoryCopy[type];
  const [rows, setRows] = useState(savedRows);
  const [showErrors, setShowErrors] = useState(false);
  const invalid = rows.some((r) => Object.values(inventoryProblems(type, r)).some(Boolean));

  function edit(offeringId: string, patch: Partial<InventoryRow>) {
    setRows((current) => current.map((r) => (r.offeringId === offeringId ? { ...r, ...patch } : r)));
    onEdit();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setShowErrors(invalid));
    if (invalid) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    onSubmit(toInventoryInput(type, rows));
  }

  const invalidProps = (bad: boolean) =>
    showErrors && bad ? { "aria-invalid": true as const, "aria-describedby": "inventory-error" } : {};

  if (rows.length === 0) {
    return (
      <Empty title={words.empty} actions={<Btn to="/listings">Go to listings</Btn>}>
        Add one to a listing first, then set its numbers here.
      </Empty>
    );
  }
  return (
    <form noValidate onSubmit={handleSubmit}>
      <Group title={words.title} note="Your listings use the same numbers.">
        <ul className="k-card flush divide-y divide-(--line)">
          {rows.map((row) => {
            const problems = inventoryProblems(type, row);
            return (
              <li key={row.offeringId} className={`grid gap-4 p-5 sm:p-6 ${type === "HOTEL" ? "grid-cols-2 md:grid-cols-[minmax(0,1fr)_130px_150px] md:items-end" : "md:grid-cols-[minmax(0,1fr)_150px_minmax(0,1.6fr)]"}`}>
                <p className={`text-lg font-semibold ${type === "HOTEL" ? "col-span-2 md:col-span-1 md:pb-3" : "md:pt-9"}`}>{row.name}</p>
                <label className="k-field content-start">
                  <span className="k-legend">{words.count}</span>
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    aria-label={`${words.count}: ${row.name}`}
                    value={row.count}
                    onChange={(e) => edit(row.offeringId, { count: e.target.value })}
                    {...invalidProps(problems.count)}
                  />
                </label>
                {type === "HOTEL" ? (
                  <label className="k-field content-start">
                    <span className="k-legend">{words.second}</span>
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      aria-label={`${words.second}: ${row.name}`}
                      value={row.second}
                      onChange={(e) => edit(row.offeringId, { second: e.target.value })}
                      {...invalidProps(problems.second)}
                    />
                  </label>
                ) : (
                  <div role="group" aria-label={`${words.second}: ${row.name}`} className="grid content-start gap-2">
                    <span className="k-legend">{words.second}</span>
                    <TimeList
                      label="Start time"
                      times={row.times}
                      onChange={(times) => edit(row.offeringId, { times })}
                      max={maxDepartures}
                      invalid={showErrors && problems.second}
                      describedBy={showErrors && problems.second ? "inventory-error" : undefined}
                    />
                  </div>
                )}
                {/* A saved number under what's already booked would leave someone without a room or a seat. */}
                <p role="status" className={`text-[15px] text-(--warn) empty:hidden ${type === "HOTEL" ? "col-span-2 md:col-span-3" : "md:col-span-3"}`}>
                  {row.count !== "" && isWhole(row.count, 0, 10000) && Number(row.count) < row.taken &&
                    `${row.taken} ${row.taken === 1 ? "is" : "are"} already booked ${type === "HOTEL" ? "tonight" : "on one trip"}. Those bookings stay, so message the guests first if you can’t keep them.`}
                </p>
              </li>
            );
          })}
        </ul>
        {showErrors && invalid && (
          <p id="inventory-error" className="mt-3 text-sm font-semibold text-(--bad)">
            {words.error}
          </p>
        )}
      </Group>
      {saving}
    </form>
  );
}

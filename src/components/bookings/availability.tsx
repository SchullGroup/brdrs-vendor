"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { control, Field, inputClass, pickedTimes, Select, TimeList } from "@/components/listing/form-controls";
import { Editable, ViewOnlyNote } from "@/components/shell/access";
import {
  useAddDateBlock,
  useAvailability,
  useDayCapacity,
  useRoomNight,
  useInventory,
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
import { errorMessage } from "@/lib/api/client";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDateRange, formatFullDate } from "@/lib/format";
import { addDays } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60";
const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

// Restaurants set service slots and tables; hotels rooms per room type; tours departures per package.
export function AvailabilityPage() {
  const type = useMe().vendor.type;
  return type === "RESTAURANT" ? <RestaurantAvailabilityPage /> : <InventoryPage type={type} />;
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
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Availability &amp; Inventory</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-success">
            {saved && "Availability saved"}
          </p>
          <Editable area="LISTING" min="EDIT">
            <button
              type="submit"
              form="availability-form"
              disabled={!availability.data || save.isPending}
              className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {save.isPending ? "Saving…" : "Save availability"}
            </button>
          </Editable>
        </div>
      </div>
      <ViewOnlyNote area="LISTING" min="EDIT" className="mt-4" />
      {save.error && (
        <p role="alert" className="mt-3 text-sm text-red-600 sm:text-right">
          {errorMessage(save.error, "We couldn't save availability. Try again.")}
        </p>
      )}

      {availability.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(availability.error, "We couldn't load availability.")}</p>
          <button type="button" onClick={() => availability.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !availability.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading availability…
        </p>
      ) : (
        // Two columns from xl: below that the table inventory needs the full width.
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
          <div className="flex min-w-0 flex-col gap-5">
            <Editable area="LISTING" min="EDIT">
              <CapacityForm
                key={resets}
                availability={availability.data}
                onEdit={() => setSaved(false)}
                onSubmit={async (values) => {
                  setSaved(false);
                  try {
                    await save.mutateAsync(values);
                  } catch {
                    return; // shown under the Save button
                  }
                  setResets((n) => n + 1);
                  setSaved(true);
                }}
              />
              <BlockDates branchId={branchId} blocks={availability.data.blocks} />
            </Editable>
          </div>
          <div className="flex flex-col gap-5">
            <DayCapacity branchId={branchId} note={availability.data.note} />
          </div>
        </div>
      )}
    </>
  );
}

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
    errors.tables = "Give each table type a name, 1–500 tables and 1–100 seats each.";
  return errors;
}

function CapacityForm({
  availability,
  onEdit,
  onSubmit,
}: {
  availability: RestaurantAvailability;
  onEdit: () => void;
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
    <form id="availability-form" noValidate onSubmit={handleSubmit}>
      <section id="service-capacity" className={`scroll-mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Service capacity</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field id="capacity" label="Guests per slot" error={errors.capacity}>
            <input
              {...control("capacity", errors.capacity)}
              inputMode="numeric"
              className={inputClass}
              value={values.capacity}
              onChange={(e) => change({ capacity: e.target.value })}
            />
          </Field>
          <Field id="duration" label="Reservation duration">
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
          <fieldset key={service} className="mt-5">
            <legend className="text-sm font-medium">{service === "lunch" ? "Lunch slots" : "Dinner slots"}</legend>
            <div className="mt-2">
              <TimeList
                label={service === "lunch" ? "Lunch slot" : "Dinner slot"}
                times={values[service]}
                onChange={(times) => change({ [service]: times })}
                max={maxSlots}
                invalid={!!errors.slots}
                describedBy={errors.slots ? "slots-error" : undefined}
              />
            </div>
          </fieldset>
        ))}
        {errors.slots && (
          <p id="slots-error" className="mt-1.5 text-sm text-red-600">
            {errors.slots}
          </p>
        )}

        {rows ? (
          <TableEditor
            rows={rows}
            showErrors={!!errors.tables}
            onChange={editRow}
            onRemove={(key) => change({ tables: rows.filter((r) => r.key !== key) })}
            onAdd={() => change({ tables: [...rows, blankRow()] })}
          />
        ) : tableTypes.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No tables set up yet.</p>
        ) : (
          // Below md each row renders as a stacked card; from md it's a normal table.
          <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
            <table className="w-full text-left text-[15px]">
              <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
                <tr>
                  <th className={headCell}>Table type</th>
                  <th className={headCell}>Tables</th>
                  <th className={headCell}>Seats each</th>
                  <th className={headCell}>Total seats</th>
                </tr>
              </thead>
              <tbody className="flex flex-col gap-3 md:table-row-group">
                {tableTypes.map((t) => (
                  <tr
                    key={t.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                  >
                    <td className={`font-medium md:font-normal ${cell}`}>{t.name}</td>
                    <td className={`row-start-2 ${cell}`}>
                      {t.tableCount}
                      {/* No column header on the card, so say what the numbers are. */}
                      <span className="md:hidden">
                        {" "}
                        {t.tableCount === 1 ? "table" : "tables"} <span className="text-muted">× {t.seatsEach} seats</span>
                      </span>
                    </td>
                    <td className={`hidden md:table-cell ${cell}`}>{t.seatsEach}</td>
                    <td className={`row-span-2 text-right md:text-left ${cell}`}>
                      {t.totalSeats}
                      <span className="md:hidden"> seats</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {errors.tables && (
          <p id="tables-error" className="mt-1.5 text-sm text-red-600">
            {errors.tables}
          </p>
        )}

        {rows ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                change({ tables: null });
                setErrors((e) => ({ ...e, tables: undefined }));
              }}
            >
              Cancel table changes
            </button>
            <p className="text-sm text-muted">Save availability to apply. Removed table types are deleted.</p>
          </div>
        ) : (
          <button type="button" className={`mt-5 ${buttonClass}`} onClick={startEditing}>
            {tableTypes.length > 0 ? "Edit table inventory" : "Add tables"}
          </button>
        )}
      </section>
    </form>
  );
}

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
  const columns = "md:grid-cols-[minmax(0,1fr)_96px_96px_96px_auto]";
  // Each input's label is visible on the phone card and read from the header row from md.
  const label = "flex flex-col gap-1.5 text-sm font-medium md:font-normal";
  const hint = "md:sr-only";
  const invalidProps = (bad: boolean) =>
    showErrors && bad ? { "aria-invalid": true as const, "aria-describedby": "tables-error" } : {};

  return (
    <div className="mt-5 flex flex-col gap-3">
      <div aria-hidden className={`hidden gap-3 rounded-md bg-subtle px-4 py-3 text-[13px] text-muted md:grid ${columns}`}>
        <span>Table type</span>
        <span>Tables</span>
        <span>Seats each</span>
        <span>Total seats</span>
        <span className="w-17" />
      </div>
      {rows.map((row) => {
        const problems = rowProblems(row);
        const total = isCount(row.count, 500) && isCount(row.seats, 100) ? Number(row.count) * Number(row.seats) : null;
        return (
          <div
            key={row.key}
            className={`grid grid-cols-2 items-end gap-3 rounded-md border border-line p-4 md:items-center md:border-0 md:px-4 md:py-0 ${columns}`}
          >
            <label className={`col-span-2 md:col-span-1 ${label}`}>
              <span className={hint}>Table type</span>
              <input
                className={inputClass}
                maxLength={60}
                placeholder="Six-person"
                value={row.name}
                onChange={(e) => onChange(row.key, { name: e.target.value })}
                {...invalidProps(problems.name)}
              />
            </label>
            <label className={label}>
              <span className={hint}>Tables</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={row.count}
                onChange={(e) => onChange(row.key, { count: e.target.value })}
                {...invalidProps(problems.count)}
              />
            </label>
            <label className={label}>
              <span className={hint}>Seats each</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={row.seats}
                onChange={(e) => onChange(row.key, { seats: e.target.value })}
                {...invalidProps(problems.seats)}
              />
            </label>
            <p className="text-[15px]">
              {total ?? "–"}
              <span className="md:hidden"> seats in total</span>
            </p>
            <button type="button" onClick={() => onRemove(row.key)} className="w-17 text-right text-[15px] hover:text-brand md:text-left">
              Remove<span className="sr-only"> {row.name || "this table type"}</span>
            </button>
          </div>
        );
      })}
      <div>
        <button type="button" onClick={onAdd} className={buttonClass}>
          Add table type
        </button>
      </div>
    </div>
  );
}

type BlockErrors = Partial<Record<"from" | "to", string>>;

// Blocks are added and removed straight away; Save availability is for the capacity form.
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
    if (!from) found.from = "Choose the first blocked date.";
    if (!to) found.to = "Choose the last blocked date.";
    else if (from && to < from) found.to = "Choose a date on or after the first date.";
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
    <section className={card}>
      <h2 className="text-lg font-semibold">Block dates</h2>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="block-from" label="From" error={errors.from}>
            <input
              {...control("block-from", errors.from)}
              type="date"
              min={today}
              className={inputClass}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field id="block-to" label="To" error={errors.to}>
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
        <Field id="block-reason" label="Reason">
          <input
            id="block-reason"
            maxLength={200}
            className={inputClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={add.isPending} className={buttonClass}>
            {add.isPending ? "Adding…" : "Add date block"}
          </button>
          {/* Existing bookings in the period stay booked; say how many so the vendor can contact them. */}
          <p role="status" className="text-sm text-warning">
            {add.data?.warning}
          </p>
        </div>
        {add.error && (
          <p role="alert" className="-mt-2 text-sm text-red-600">
            {errorMessage(add.error, "We couldn't add the date block. Try again.")}
          </p>
        )}
      </form>

      {remove.error && (
        <p role="alert" className="mt-5 text-sm text-red-600">
          {errorMessage(remove.error, "We couldn't remove the date block. Try again.")}
        </p>
      )}
      {blocks.length === 0 ? (
        <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No dates blocked.</p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className={headCell}>Blocked dates</th>
                <th className={headCell}>Reason</th>
                <th className={headCell}>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {blocks.map((b) => {
                const dates = `${formatDateRange(b.fromDate, b.toDate)}${b.startTime ? ` · ${b.scope}` : ""}`;
                const removing = remove.isPending && remove.variables === b.id;
                return (
                  <tr
                    key={b.id}
                    className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                  >
                    <td className={`font-medium md:font-normal ${cell}`}>{dates}</td>
                    <td className={`row-start-2 ${b.reason ? "" : "text-muted"} ${cell}`}>{b.reason || "No reason given"}</td>
                    <td className={`row-span-2 text-right md:text-left ${cell}`}>
                      <button
                        type="button"
                        disabled={removing}
                        onClick={() => remove.mutate(b.id)}
                        className="hover:text-brand disabled:text-muted"
                      >
                        {removing ? "Removing…" : "Remove"}
                        <span className="sr-only"> block on {dates}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// Confirmed capacity per slot on one day.
function DayCapacity({ branchId, note }: { branchId: string | undefined; note: string }) {
  const { today } = useMe();
  const [offset, setOffset] = useState(0);
  const date = addDays(today, offset);
  const day = useDayCapacity(branchId, date);
  const slots = day.data?.slots ?? [];

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-lg font-semibold">
          {formatFullDate(date)}
        </h2>
        <div className="flex shrink-0 rounded-md border border-line">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setOffset((n) => n - 1)}
            className="rounded-l-md p-2 hover:bg-subtle"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => setOffset((n) => n + 1)}
            className="rounded-r-md border-l border-line p-2 hover:bg-subtle"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {day.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(day.error, "We couldn't load this day.")}</p>
          <button type="button" onClick={() => day.refetch()} className={`mt-3 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !day.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading…
        </p>
      ) : slots.length === 0 ? (
        <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No slots set up yet.</p>
      ) : (
        <div className={`mt-5 overflow-hidden rounded-md border border-line ${day.isPlaceholderData ? "opacity-60" : ""}`}>
          <table className="w-full text-left text-[15px]">
            <thead className="bg-subtle text-[13px] text-muted">
              <tr>
                <th className={headCell}>Slot</th>
                <th className={headCell}>Booked</th>
                <th className={headCell}>Available</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot.time} className="border-t border-line">
                  <td className="px-4 py-[18px]">{slot.time}</td>
                  <td className="px-4 py-[18px] whitespace-nowrap">
                    {slot.booked} / {slot.capacity}
                  </td>
                  <td className={`px-4 py-[18px] whitespace-nowrap ${slot.blocked ? "text-warning" : ""}`}>
                    {slot.blocked ? "Blocked" : `${slot.available} seats`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-5 text-sm text-muted">{note}</p>
    </section>
  );
}

// Rooms per room type on one night, like DayCapacity for a restaurant's slots.
function RoomNight({ branchId }: { branchId: string | undefined }) {
  const { today } = useMe();
  const [offset, setOffset] = useState(0);
  const date = addDays(today, offset);
  const night = useRoomNight(branchId, date);
  const rooms = night.data ?? [];

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-lg font-semibold">
          Night of {formatFullDate(date)}
        </h2>
        <div className="flex shrink-0 rounded-md border border-line">
          <button
            type="button"
            aria-label="Previous night"
            onClick={() => setOffset((n) => n - 1)}
            className="rounded-l-md p-2 hover:bg-subtle"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next night"
            onClick={() => setOffset((n) => n + 1)}
            className="rounded-r-md border-l border-line p-2 hover:bg-subtle"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {night.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(night.error, "We couldn't load this night.")}</p>
          <button type="button" onClick={() => night.refetch()} className={`mt-3 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !night.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading…
        </p>
      ) : rooms.length === 0 ? (
        <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No room types yet.</p>
      ) : (
        <div className={`mt-5 overflow-hidden rounded-md border border-line ${night.isPlaceholderData ? "opacity-60" : ""}`}>
          <table className="w-full text-left text-[15px]">
            <thead className="bg-subtle text-[13px] text-muted">
              <tr>
                <th className={headCell}>Room type</th>
                <th className={headCell}>Booked</th>
                <th className={headCell}>Free</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <tr key={room.offeringId} className="border-t border-line">
                  <td className="px-4 py-[18px] break-words">{room.name}</td>
                  <td className="px-4 py-[18px] whitespace-nowrap">
                    {room.booked} / {room.roomsAvailable ?? 0}
                  </td>
                  <td className={`px-4 py-[18px] whitespace-nowrap ${room.blocked ? "text-warning" : ""}`}>
                    {room.blocked ? "Blocked" : room.available}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-5 text-sm text-muted">Confirmed stays only: a request holds no room until you accept it.</p>
    </section>
  );
}

// One room type or tour package being edited. Hotels: rooms available and guests per room (second).
// Tours: guests per departure and departure times (times, "HH:mm", "" for one not picked yet).
type InventoryRow = { offeringId: string; name: string; count: string; second: string; times: string[] };

const maxDepartures = 12; // the backend's limit per package

const inventoryCopy = {
  HOTEL: {
    section: "Rooms",
    item: "Room type",
    count: "Rooms available",
    second: "Guests per room",
    empty: "No room types yet.",
    add: "Add a room type",
    error: "Give each room type 0 to 10,000 rooms and 1 to 100 guests per room.",
    about:
      "Rooms available and guests per room are saved on each room type, so Products & pricing shows them too. Add, rename or price room types there.",
  },
  TOUR: {
    section: "Departures",
    item: "Package",
    count: "Guests per departure",
    second: "Departure times",
    empty: "No tour packages yet.",
    add: "Add a tour package",
    error: "Give each package 1 to 10,000 guests and at least one departure time.",
    about:
      "Guests per departure and departure times are saved on each package, so Products & pricing shows them too. Add, rename or price packages there.",
  },
} as const;

function toInventoryRows(data: HotelAvailability | TourAvailability): InventoryRow[] {
  return data.type === "HOTEL"
    ? data.rooms.map((r) => ({
        offeringId: r.offeringId,
        name: r.name,
        count: r.roomsAvailable == null ? "" : String(r.roomsAvailable),
        second: r.maxGuests == null ? "" : String(r.maxGuests),
        times: [],
      }))
    : data.packages.map((p) => ({
        offeringId: p.offeringId,
        name: p.name,
        count: p.guestsPerSlot == null ? "" : String(p.guestsPerSlot),
        second: "",
        times: p.departureTimes,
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
  // Bumped on Save, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);
  const words = inventoryCopy[type];
  const rows = inventory.data ? toInventoryRows(inventory.data) : [];

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Availability &amp; Inventory</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-success">
            {saved && "Availability saved"}
          </p>
          <Editable area="LISTING" min="EDIT">
            <button
              type="submit"
              form="availability-form"
              disabled={rows.length === 0 || save.isPending}
              className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {save.isPending ? "Saving…" : "Save availability"}
            </button>
          </Editable>
        </div>
      </div>
      <ViewOnlyNote area="LISTING" min="EDIT" className="mt-4" />
      {save.error && (
        <p role="alert" className="mt-3 text-sm text-red-600 sm:text-right">
          {errorMessage(save.error, "We couldn't save availability. Try again.")}
        </p>
      )}

      {inventory.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(inventory.error, "We couldn't load availability.")}</p>
          <button type="button" onClick={() => inventory.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !inventory.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading availability…
        </p>
      ) : (
        // Two columns from xl: below that the inventory table needs the full width.
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
          <div className="flex min-w-0 flex-col gap-5">
            <Editable area="LISTING" min="EDIT">
              <InventoryForm
                key={resets}
                type={type}
                rows={rows}
                onEdit={() => setSaved(false)}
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
              <BlockDates branchId={branchId} blocks={inventory.data.blocks} />
            </Editable>
          </div>
          <div className="flex flex-col gap-5">
            {type === "HOTEL" && <RoomNight branchId={branchId} />}
            <section className={card}>
              <h2 className="text-lg font-semibold">How this works</h2>
              <p className="mt-5 text-[15px]">{words.about}</p>
              <p className="mt-4 text-sm text-muted">Blocked dates apply to the whole branch.</p>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function InventoryForm({
  type,
  rows: savedRows,
  onEdit,
  onSubmit,
}: {
  type: "HOTEL" | "TOUR";
  rows: InventoryRow[];
  onEdit: () => void;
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

  const columns = "md:grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)]";
  // Each input's label is visible on the phone card and read from the header row from md.
  const label = "flex flex-col gap-1.5 text-sm font-medium md:font-normal";
  const hint = "md:sr-only";
  const invalidProps = (bad: boolean) =>
    showErrors && bad ? { "aria-invalid": true as const, "aria-describedby": "inventory-error" } : {};

  return (
    <form id="availability-form" noValidate onSubmit={handleSubmit}>
      <section className={card}>
        <h2 className="text-lg font-semibold">{words.section}</h2>
        {rows.length === 0 ? (
          <div className="mt-5 rounded-md border border-line p-4 text-[15px]">
            <p className="text-muted">{words.empty}</p>
            <Link href="/listing/products/new" className="mt-2 inline-block font-medium text-brand hover:underline">
              {words.add}
            </Link>
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            <div aria-hidden className={`hidden gap-3 rounded-md bg-subtle px-4 py-3 text-[13px] text-muted md:grid ${columns}`}>
              <span>{words.item}</span>
              <span>{words.count}</span>
              <span>{words.second}</span>
            </div>
            {rows.map((row) => {
              const problems = inventoryProblems(type, row);
              return (
                <div
                  key={row.offeringId}
                  className={`grid grid-cols-2 items-end gap-3 rounded-md border border-line p-4 md:items-center md:border-0 md:px-4 md:py-0 ${columns}`}
                >
                  <p className="col-span-2 text-[15px] font-medium md:col-span-1 md:font-normal">{row.name}</p>
                  <label className={label}>
                    <span className={hint}>{words.count}</span>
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
                    <label className={label}>
                      <span className={hint}>{words.second}</span>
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
                    <div role="group" aria-label={`${words.second}: ${row.name}`} className={`col-span-2 md:col-span-1 ${label}`}>
                      <span className={hint}>{words.second}</span>
                      <TimeList
                        label="Departure time"
                        times={row.times}
                        onChange={(times) => edit(row.offeringId, { times })}
                        max={maxDepartures}
                        invalid={showErrors && problems.second}
                        describedBy={showErrors && problems.second ? "inventory-error" : undefined}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {showErrors && invalid && (
          <p id="inventory-error" className="mt-1.5 text-sm text-red-600">
            {words.error}
          </p>
        )}
      </section>
    </form>
  );
}

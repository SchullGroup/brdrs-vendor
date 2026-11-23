"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { SetupTabs } from "@/components/listing/setup-tabs";
import { daySlots } from "@/lib/availability";
import { formatDateRange, formatFullDate } from "@/lib/format";
import {
  lagosDate,
  selectCurrentBranch,
  useVendorStore,
  type Availability,
  type Branch,
  type Table,
} from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

export function AvailabilityPage() {
  const branch = useVendorStore(selectCurrentBranch);
  const availability = useVendorStore((s) => (branch ? s.availability[branch.id] : undefined));
  // Bumped on Save, so the form remounts with the stored values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  if (!branch || !availability) return null;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Availability &amp; Inventory</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-success">
            {saved && "Availability saved"}
          </p>
          <button
            type="submit"
            form="availability-form"
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Save availability
          </button>
        </div>
      </div>

      <div className="mt-6">
        <SetupTabs
          label="Inventory type"
          tabs={[
            { label: "Restaurant · Tables", href: "#service-capacity" },
            { label: "Hotel · Rooms", href: "#hotel-rooms" },
            { label: "Tour · Slots", href: "#tour-slots" },
          ]}
        />
      </div>

      {/* Two columns from xl: below that the table inventory needs the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <CapacityForm
            key={resets}
            branch={branch}
            availability={availability}
            onEdit={() => setSaved(false)}
            onSaved={() => {
              setResets((n) => n + 1);
              setSaved(true);
            }}
          />
          <BlockDates branchId={branch.id} />
        </div>
        <div className="flex flex-col gap-5">
          <DayCapacity branch={branch} availability={availability} />
          <OtherInventoryTypes />
        </div>
      </div>
    </>
  );
}

const durations = [60, 90, 120, 150, 180];

const seatWords = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const tableType = (seats: number) => `${seatWords[seats] ?? seats}-person`;

// Table counts by size, smallest first.
function tableTypes(tables: Table[]) {
  const counts = new Map<number, number>();
  for (const t of tables) counts.set(t.seats, (counts.get(t.seats) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a - b).map(([seats, count]) => ({ seats, count }));
}

const tableNumber = (t: Table) => Number(t.name.replace(/\D/g, ""));

// Removes the highest-numbered tables of a size, or adds new ones after the highest number in use.
function resizeTables(tables: Table[], seats: number, count: number) {
  const same = tables.filter((t) => t.seats === seats).sort((a, b) => tableNumber(a) - tableNumber(b));
  if (count <= same.length) {
    const removed = new Set(same.slice(count).map((t) => t.name));
    return tables.filter((t) => !removed.has(t.name));
  }
  let next = Math.max(0, ...tables.map(tableNumber));
  const added = Array.from({ length: count - same.length }, () => ({
    name: `Table ${String(++next).padStart(2, "0")}`,
    seats,
  }));
  return [...tables, ...added];
}

// "12:00 · 13:30, 15:00" → ["12:00", "13:30", "15:00"]; null if any part isn't a 24-hour time.
function parseSlots(text: string) {
  const times = text
    .split(/[\s·,]+/)
    .filter(Boolean)
    .map((part) => /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(part));
  if (times.some((m) => !m)) return null;
  return [...new Set(times.map((m) => `${m![1].padStart(2, "0")}:${m![2]}`))].sort();
}

type Values = {
  capacity: string;
  duration: number;
  lunch: string;
  dinner: string;
  tableCounts: Record<number, string> | null; // null = not editing the table inventory
};

type Errors = Partial<Record<"capacity" | "lunch" | "dinner" | "tables", string>>;

const slotsError = "Enter start times in 24-hour time, like 12:00 · 13:30.";

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!/^\d+$/.test(v.capacity) || Number(v.capacity) < 1) errors.capacity = "Enter at least 1 guest.";
  const lunch = parseSlots(v.lunch);
  const dinner = parseSlots(v.dinner);
  if (!lunch) errors.lunch = slotsError;
  if (!dinner) errors.dinner = slotsError;
  if (lunch?.length === 0 && dinner?.length === 0) errors.lunch = "Add at least one lunch or dinner slot.";
  if (v.tableCounts && Object.values(v.tableCounts).some((n) => !/^\d+$/.test(n)))
    errors.tables = "Enter a whole number of tables, or 0.";
  return errors;
}

function CapacityForm({
  branch,
  availability,
  onEdit,
  onSaved,
}: {
  branch: Branch;
  availability: Availability;
  onEdit: () => void;
  onSaved: () => void;
}) {
  const saveAvailability = useVendorStore((s) => s.saveAvailability);
  const [values, setValues] = useState<Values>(() => ({
    capacity: String(branch.capacityPerSlot),
    duration: availability.durationMinutes,
    lunch: availability.slots.lunch.join(" · "),
    dinner: availability.slots.dinner.join(" · "),
    tableCounts: null,
  }));
  const [errors, setErrors] = useState<Errors>({});

  const types = tableTypes(availability.tables);
  const change = (patch: Partial<Values>) => {
    setValues((v) => ({ ...v, ...patch }));
    onEdit();
  };
  const set = (key: "capacity" | "lunch" | "dinner") => (e: React.ChangeEvent<HTMLInputElement>) =>
    change({ [key]: e.target.value });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(values);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    const counts = values.tableCounts;
    const tables = counts
      ? types.reduce((all, { seats }) => resizeTables(all, seats, Number(counts[seats])), availability.tables)
      : availability.tables;
    saveAvailability(branch.id, Number(values.capacity), {
      durationMinutes: values.duration,
      slots: { lunch: parseSlots(values.lunch)!, dinner: parseSlots(values.dinner)! },
      tables,
    });
    onSaved();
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
              onChange={set("capacity")}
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
          <Field id="lunch-slots" label="Lunch slots" error={errors.lunch}>
            <input {...control("lunch-slots", errors.lunch)} className={inputClass} value={values.lunch} onChange={set("lunch")} />
          </Field>
          <Field id="dinner-slots" label="Dinner slots" error={errors.dinner}>
            <input
              {...control("dinner-slots", errors.dinner)}
              className={inputClass}
              value={values.dinner}
              onChange={set("dinner")}
            />
          </Field>
        </div>

        {types.length === 0 ? (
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
                {types.map(({ seats, count }) => {
                  const draft = values.tableCounts?.[seats];
                  const shown = draft ?? String(count);
                  const invalid = draft !== undefined && !/^\d+$/.test(draft);
                  return (
                    <tr
                      key={seats}
                      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                    >
                      <td className={`font-medium md:font-normal ${cell}`}>{tableType(seats)}</td>
                      <td className={`row-start-2 ${cell}`}>
                        {draft === undefined ? (
                          <>
                            {count}
                            <span className="md:hidden"> {count === 1 ? "table" : "tables"}</span>
                          </>
                        ) : (
                          <input
                            aria-label={`${tableType(seats)} tables`}
                            aria-invalid={invalid || undefined}
                            aria-describedby={invalid ? "tables-error" : undefined}
                            inputMode="numeric"
                            className={`${inputClass} w-20`}
                            value={draft}
                            onChange={(e) => change({ tableCounts: { ...values.tableCounts, [seats]: e.target.value } })}
                          />
                        )}
                        {/* No column header on the card, so say what the numbers are. */}
                        <span className="text-muted md:hidden"> × {seats} seats</span>
                      </td>
                      <td className={`hidden md:table-cell ${cell}`}>{seats}</td>
                      <td className={`row-span-2 text-right md:text-left ${cell}`}>
                        {/^\d+$/.test(shown) ? Number(shown) * seats : "–"}
                        <span className="md:hidden"> seats</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {errors.tables && (
          <p id="tables-error" className="mt-1.5 text-sm text-red-600">
            {errors.tables}
          </p>
        )}

        {values.tableCounts ? (
          <p className="mt-5 text-sm text-muted">New tables take the next free numbers. Save availability to apply.</p>
        ) : (
          types.length > 0 && (
            <button
              type="button"
              className={`mt-5 ${buttonClass}`}
              onClick={() => change({ tableCounts: Object.fromEntries(types.map((t) => [t.seats, String(t.count)])) })}
            >
              Edit table inventory
            </button>
          )
        )}
      </section>
    </form>
  );
}

type BlockErrors = Partial<Record<"from" | "to", string>>;

// Blocks are added and removed straight away; Save availability is for the capacity form.
function BlockDates({ branchId }: { branchId: string }) {
  const allBlocks = useVendorStore((s) => s.dateBlocks);
  const addDateBlock = useVendorStore((s) => s.addDateBlock);
  const removeDateBlock = useVendorStore((s) => s.removeDateBlock);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<BlockErrors>({});

  const today = lagosDate(0);
  // Blocks that have ended are no longer listed.
  const blocks = allBlocks
    .filter((b) => b.branchId === branchId && b.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from));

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
    addDateBlock({ branchId, from, to, times: null, reason: reason.trim() });
    setFrom("");
    setTo("");
    setReason("");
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
          <input id="block-reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div>
          <button type="submit" className={buttonClass}>
            Add date block
          </button>
        </div>
      </form>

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
                const dates = `${formatDateRange(b.from, b.to)}${b.times ? ` · ${b.times.from}–${b.times.to}` : ""}`;
                return (
                  <tr
                    key={b.id}
                    className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                  >
                    <td className={`font-medium md:font-normal ${cell}`}>{dates}</td>
                    <td className={`row-start-2 ${b.reason ? "" : "text-muted"} ${cell}`}>{b.reason || "No reason given"}</td>
                    <td className={`row-span-2 text-right md:text-left ${cell}`}>
                      <button type="button" onClick={() => removeDateBlock(b.id)} className="hover:text-brand">
                        Remove<span className="sr-only"> block on {dates}</span>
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

// Confirmed capacity on one day, from the saved availability.
function DayCapacity({ branch, availability }: { branch: Branch; availability: Availability }) {
  const allBookings = useVendorStore((s) => s.bookings);
  const allBlocks = useVendorStore((s) => s.dateBlocks);
  const [offset, setOffset] = useState(0);

  const date = lagosDate(offset);
  const slots = daySlots(
    date,
    branch.capacityPerSlot,
    availability,
    allBookings.filter((b) => b.branchId === branch.id),
    allBlocks.filter((b) => b.branchId === branch.id),
  );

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

      {slots.length === 0 ? (
        <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No slots set up yet.</p>
      ) : (
        <div className="mt-5 overflow-hidden rounded-md border border-line">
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
                    {slot.booked} / {branch.capacityPerSlot}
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
      <p className="mt-5 text-sm text-muted">Pending requests are not included in confirmed capacity.</p>
    </section>
  );
}

// Static: only the restaurant setup is built (as on Products & pricing).
function OtherInventoryTypes() {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Other inventory types</h2>
      <h3 id="hotel-rooms" className="mt-5 scroll-mt-6 text-[15px] font-semibold">
        Hotel rooms
      </h3>
      <p className="mt-2.5 text-sm text-muted">
        Track rooms by type and night. Set rooms available, maximum occupancy and closed dates.
      </p>
      <h3 id="tour-slots" className="mt-5 scroll-mt-6 text-[15px] font-semibold">
        Tour departure slots
      </h3>
      <p className="mt-2.5 text-sm text-muted">Set departure times, guests per slot and blocked departures.</p>
      <button type="button" disabled className={`mt-5 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}>
        Change inventory type
      </button>
    </section>
  );
}

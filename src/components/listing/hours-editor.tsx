"use client";

import type { Day, OpeningHoursRow } from "@/lib/api/listing";
import { weekdayLabel } from "@/lib/labels";
import { weekdays, type Branch, type Weekday } from "@/store/vendor-store";

export type HoursDraft = Record<Weekday, { open: boolean; opensAt: string; closesAt: string }>;
export type HoursErrors = Partial<Record<Weekday | "all", string>>;

// Closed days keep their last times, so ticking "Open" again brings them back.
export function toHoursDraft(hours: Branch["hours"]): HoursDraft {
  return Object.fromEntries(
    weekdays.map((d) => [d, { open: hours[d] !== null, opensAt: hours[d]?.opensAt ?? "", closesAt: hours[d]?.closesAt ?? "" }]),
  ) as HoursDraft;
}

export function fromHoursDraft(draft: HoursDraft): Branch["hours"] {
  return Object.fromEntries(
    weekdays.map((d) => [d, draft[d].open ? { opensAt: draft[d].opensAt, closesAt: draft[d].closesAt } : null]),
  ) as Branch["hours"];
}

// API rows ({ days: ["MON", "TUE"], opens, closes }) ↔ one entry per weekday, as the hours editor uses.
export function toWeekHours(rows: OpeningHoursRow[]): Branch["hours"] {
  return Object.fromEntries(
    weekdays.map((d) => {
      const row = rows.find((r) => r.days.includes(d.toUpperCase() as Day));
      return [d, row ? { opensAt: row.opens, closesAt: row.closes } : null];
    }),
  ) as Branch["hours"];
}

export function toRows(hours: Branch["hours"]): OpeningHoursRow[] {
  const rows = new Map<string, OpeningHoursRow>();
  for (const d of weekdays) {
    const h = hours[d];
    if (!h) continue;
    const key = `${h.opensAt}-${h.closesAt}`;
    const row = rows.get(key) ?? { days: [], opens: h.opensAt, closes: h.closesAt };
    row.days.push(d.toUpperCase() as Day);
    rows.set(key, row);
  }
  return [...rows.values()];
}

const time24 = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateHours(draft: HoursDraft): HoursErrors {
  const errors: HoursErrors = {};
  for (const d of weekdays) {
    const { open, opensAt, closesAt } = draft[d];
    if (!open) continue;
    if (!time24.test(opensAt) || !time24.test(closesAt)) errors[d] = "Use 24-hour times, like 11:00.";
    // Same-day hours only for now (spec, open question 4). "HH:mm" strings compare in time order.
    else if (closesAt <= opensAt) errors[d] = "Closing time must be after opening time.";
  }
  if (weekdays.every((d) => !draft[d].open)) errors.all = "Open on at least one day.";
  return errors;
}

const timeClass =
  "h-11 w-full min-w-0 rounded-md border border-line bg-white px-3 text-[15px] aria-invalid:border-red-600";

// One row per weekday. The caller labels the group through `labelledBy`.
export function HoursEditor({
  id,
  labelledBy,
  value,
  errors,
  onChange,
}: {
  id: string;
  labelledBy: string;
  value: HoursDraft;
  errors: HoursErrors;
  onChange: (value: HoursDraft) => void;
}) {
  const update = (day: Weekday, patch: Partial<HoursDraft[Weekday]>) =>
    onChange({ ...value, [day]: { ...value[day], ...patch } });

  return (
    <fieldset aria-labelledby={labelledBy} aria-describedby={errors.all ? `${id}-error` : undefined}>
      <div aria-hidden className="grid grid-cols-[minmax(0,8rem)_1fr_1fr] gap-x-2 text-[13px] text-muted">
        <span />
        <span>Opens</span>
        <span>Closes</span>
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {weekdays.map((day) => {
          const { open, opensAt, closesAt } = value[day];
          const error = errors[day];
          const errorId = `${id}-${day}-error`;
          const timeProps = {
            className: timeClass,
            inputMode: "numeric" as const,
            placeholder: "HH:MM",
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error ? errorId : undefined,
          };
          return (
            <li key={day}>
              <div className="grid grid-cols-[minmax(0,8rem)_1fr_1fr] items-center gap-x-2">
                <label className="flex items-center gap-2.5 text-[15px]">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-brand"
                    checked={open}
                    onChange={(e) => update(day, { open: e.target.checked })}
                  />
                  <span className="truncate">{weekdayLabel[day]}</span>
                </label>
                {/* Text inputs, not type="time": native time pickers show 12-hour time in some locales. */}
                {open ? (
                  <>
                    <input
                      {...timeProps}
                      aria-label={`${weekdayLabel[day]} opens`}
                      value={opensAt}
                      onChange={(e) => update(day, { opensAt: e.target.value })}
                    />
                    <input
                      {...timeProps}
                      aria-label={`${weekdayLabel[day]} closes`}
                      value={closesAt}
                      onChange={(e) => update(day, { closesAt: e.target.value })}
                    />
                  </>
                ) : (
                  <span className="col-span-2 flex h-11 items-center text-[15px] text-muted">Closed</span>
                )}
              </div>
              {error && (
                <p id={errorId} className="mt-1.5 text-sm text-red-600">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {errors.all && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {errors.all}
        </p>
      )}
    </fieldset>
  );
}

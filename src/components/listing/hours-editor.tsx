"use client";

import { useState } from "react";
import type { Day, OpeningHoursRow } from "@/lib/api/listing";
import { weekdayLabel, weekdayShortLabel } from "@/lib/labels";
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
    if (!time24.test(opensAt) || !time24.test(closesAt)) errors[d] = "Enter an opening and a closing time.";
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
            type: "time",
            className: timeClass,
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
                {/* The value is always 24-hour "HH:mm"; the browser may show it in 12-hour time by locale. */}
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

      <ApplyToDays
        id={id}
        days={weekdays.map((d) => ({ key: d, label: weekdayLabel[d], short: weekdayShortLabel[d] }))}
        initial={weekdays.map((d) => value[d]).find((h) => h.open && h.opensAt && h.closesAt)}
        onApply={(days, opensAt, closesAt) =>
          onChange({ ...value, ...Object.fromEntries(days.map((d) => [d, { open: true, opensAt, closesAt }])) })
        }
      />
    </fieldset>
  );
}

// "Same hours for several days": the caller opens the days picked with these times, in week order.
// Starts from `initial` (the first open day's times) or 09:00–17:00. Used by every opening-hours editor.
export function ApplyToDays<D extends string>({
  id,
  days: allDays,
  initial,
  onApply,
}: {
  id: string;
  days: { key: D; label: string; short: string }[]; // in week order
  initial?: { opensAt: string; closesAt: string };
  onApply: (days: D[], opensAt: string, closesAt: string) => void;
}) {
  const [days, setDays] = useState<D[]>([]);
  const [opensAt, setOpensAt] = useState(initial?.opensAt || "09:00");
  const [closesAt, setClosesAt] = useState(initial?.closesAt || "17:00");
  const [error, setError] = useState("");
  const [applied, setApplied] = useState("");
  const errorId = `${id}-apply-error`;

  function toggle(day: D) {
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]));
    setError("");
    setApplied("");
  }

  function apply() {
    if (days.length === 0) return setError("Choose the days to apply these hours to.");
    if (!time24.test(opensAt) || !time24.test(closesAt)) return setError("Enter an opening and a closing time.");
    if (closesAt <= opensAt) return setError("Closing time must be after opening time.");
    const picked = allDays.filter((d) => days.includes(d.key)); // in week order
    onApply(
      picked.map((d) => d.key),
      opensAt,
      closesAt,
    );
    setApplied(`Applied to ${picked.map((d) => d.short).join(", ")}.`);
    setDays([]);
  }

  const allPicked = days.length === allDays.length;

  return (
    <div className="mt-5 rounded-md bg-subtle p-4">
      <p id={`${id}-apply-label`} className="text-sm font-medium">
        Same hours for several days
      </p>
      <div role="group" aria-labelledby={`${id}-apply-label`} className="mt-3 flex flex-wrap gap-2">
        {allDays.map(({ key, label, short }) => (
          <button
            key={key}
            type="button"
            aria-pressed={days.includes(key)}
            onClick={() => toggle(key)}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              days.includes(key) ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-white hover:border-muted"
            }`}
          >
            <span aria-hidden>{short}</span>
            <span className="sr-only">{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setDays(allPicked ? [] : allDays.map((d) => d.key));
            setError("");
            setApplied("");
          }}
          className="px-1.5 py-1.5 text-sm font-medium text-brand hover:underline"
        >
          {allPicked ? "Clear" : "Every day"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex min-w-28 flex-1 flex-col gap-1.5 text-[13px] text-muted">
          Opens
          <input
            type="time"
            className={timeClass}
            aria-describedby={error ? errorId : undefined}
            value={opensAt}
            onChange={(e) => {
              setOpensAt(e.target.value);
              setError("");
            }}
          />
        </label>
        <label className="flex min-w-28 flex-1 flex-col gap-1.5 text-[13px] text-muted">
          Closes
          <input
            type="time"
            className={timeClass}
            aria-describedby={error ? errorId : undefined}
            value={closesAt}
            onChange={(e) => {
              setClosesAt(e.target.value);
              setError("");
            }}
          />
        </label>
        <button
          type="button"
          onClick={apply}
          className="h-11 rounded-md border border-line bg-white px-4 text-[15px] font-medium hover:bg-subtle"
        >
          {days.length > 1 ? `Apply to ${days.length} days` : days.length === 1 ? "Apply to 1 day" : "Apply"}
        </button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      ) : (
        <p role="status" className="mt-2 text-sm text-success empty:hidden">
          {applied}
        </p>
      )}
    </div>
  );
}

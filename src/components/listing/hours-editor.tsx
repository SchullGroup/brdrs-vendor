"use client";

import { useState } from "react";
import { Btn } from "@/kit/kit";
import type { Day, OpeningHoursRow } from "@/lib/api/listing";
import { useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { weekdayLabel, weekdayShortLabel } from "@/lib/labels";
import { weekdays, type Branch, type Weekday } from "@/store/vendor-store";
import { inputClass } from "./form-controls";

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

// Closing earlier than opening means the next morning: a club is open from 22:00 to 03:00.
export const badClosing = (opens: string, closes: string) => (LIVE ? closes === opens : closes <= opens);
export const nextMorning = (opens: string, closes: string) => time24.test(opens) && time24.test(closes) && closes < opens;
export const CLOSING = LIVE ? "Pick a closing time that isn’t the opening time." : "Closing has to be later than opening. If you close after midnight, put 23:59.";
const time24 = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateHours(draft: HoursDraft): HoursErrors {
  const errors: HoursErrors = {};
  for (const d of weekdays) {
    const { open, opensAt, closesAt } = draft[d];
    if (!open) continue;
    if (!time24.test(opensAt) || !time24.test(closesAt)) errors[d] = "Add both times.";
    else if (badClosing(opensAt, closesAt)) errors[d] = CLOSING;
  }
  if (weekdays.every((d) => !draft[d].open)) errors.all = "Open on at least one day a week.";
  return errors;
}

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
  const { timezone } = useMe().vendor;
  const update = (day: Weekday, patch: Partial<HoursDraft[Weekday]>) =>
    onChange({ ...value, [day]: { ...value[day], ...patch } });

  return (
    <fieldset aria-labelledby={labelledBy} aria-describedby={errors.all ? `${id}-error` : undefined}>
      <p className="mb-2 text-[15px] text-(--soft)">Every time is {timezone.split("/").pop()?.replaceAll("_", " ")} time.</p>
      <ul className="divide-y divide-(--line)">
        {weekdays.map((day) => {
          const { open, opensAt, closesAt } = value[day];
          const error = errors[day];
          const errorId = `${id}-${day}-error`;
          const timeProps = {
            type: "time",
            className: inputClass,
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error ? errorId : undefined,
          };
          return (
            <li key={day} className="py-2.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <label className="flex min-h-11 w-36 flex-none cursor-pointer items-center gap-3 font-medium">
                  <input type="checkbox" className="size-5 shrink-0 accent-(--blue)" checked={open} onChange={(e) => update(day, { open: e.target.checked })} />
                  {weekdayLabel[day]}
                </label>
                {/* The value is always 24-hour "HH:mm"; the browser may show it in 12-hour time by locale. */}
                {open ? (
                  <div className="grid min-w-60 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5">
                    <input {...timeProps} aria-label={`${weekdayLabel[day]} opens`} value={opensAt} onChange={(e) => update(day, { opensAt: e.target.value })} />
                    <span aria-hidden className="text-(--soft)">to</span>
                    <input {...timeProps} aria-label={`${weekdayLabel[day]} closes`} value={closesAt} onChange={(e) => update(day, { closesAt: e.target.value })} />
                  </div>
                ) : (
                  <span className="text-(--soft)">Closed</span>
                )}
              </div>
              {error ? (
                <p id={errorId} className="mt-1.5 text-sm font-semibold text-(--bad)">{error}</p>
              ) : (
                LIVE && open && nextMorning(opensAt, closesAt) && <p className="mt-1.5 text-sm text-(--soft)">Closes the next morning.</p>
              )}
            </li>
          );
        })}
      </ul>
      {errors.all && <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-(--bad)">{errors.all}</p>}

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
    if (days.length === 0) return setError("Pick some days first.");
    if (!time24.test(opensAt) || !time24.test(closesAt)) return setError("Add both times.");
    if (badClosing(opensAt, closesAt)) return setError(CLOSING);
    const picked = allDays.filter((d) => days.includes(d.key)); // in week order
    onApply(
      picked.map((d) => d.key),
      opensAt,
      closesAt,
    );
    setApplied(`Done for ${picked.map((d) => d.short).join(", ")}.`);
    setDays([]);
  }

  const allPicked = days.length === allDays.length;

  const time = (set: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    setError("");
  };

  return (
    <div className="mt-3 border-t border-(--line) pt-5">
      <p id={`${id}-apply-label`} className="k-legend">Same hours on several days?</p>
      <div role="group" aria-labelledby={`${id}-apply-label`} className="k-bar mt-3">
        {allDays.map(({ key, label, short }) => (
          <button key={key} type="button" aria-pressed={days.includes(key)} onClick={() => toggle(key)} className="k-pill">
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
          className="k-link min-h-11 px-2"
        >
          {allPicked ? "Clear" : "Every day"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <div className="grid min-w-60 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5">
          <input type="time" aria-label="Opens" className={inputClass} aria-describedby={error ? errorId : undefined} value={opensAt} onChange={time(setOpensAt)} />
          <span aria-hidden className="text-(--soft)">to</span>
          <input type="time" aria-label="Closes" className={inputClass} aria-describedby={error ? errorId : undefined} value={closesAt} onChange={time(setClosesAt)} />
        </div>
        <Btn kind="soft" onClick={apply}>{days.length > 1 ? `Use on ${days.length} days` : "Use these"}</Btn>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm font-semibold text-(--bad)">{error}</p>
      ) : (
        <p role="status" className="mt-2 text-sm font-semibold text-(--good) empty:hidden">{applied}</p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { control, Field, inputClass } from "@/components/listing/form-controls";
import {
  useMarkBooking,
  useRescheduleOptions,
  useUpdateAllocation,
  type BookingDetail,
} from "@/lib/api/bookings";
import { errorMessage } from "@/lib/api/client";

const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";

// "2026-10-09 19:30" for now in the vendor's time zone, to compare with a booking's date and start time.
function nowIn(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/**
 * Mark completed / Mark no-show for a confirmed booking once it has started. The backend also
 * waits for the no-show grace period from the booking policies, and says so if it hasn't passed.
 */
export function MarkOutcome({ booking }: { booking: BookingDetail }) {
  const mark = useMarkBooking(booking.id);
  const [confirmingNoShow, setConfirmingNoShow] = useState(false);
  const { date, startTime, timezone } = booking.reservation;
  const [started] = useState(() => nowIn(timezone) >= `${date} ${startTime}`);

  if (booking.status !== "CONFIRMED" || !started) return null;

  return (
    <div className="mt-5 border-t border-line pt-5">
      <p className="text-sm font-medium">After the visit</p>
      {confirmingNoShow ? (
        <div role="alertdialog" aria-labelledby="no-show-title" className="mt-3 rounded-md border border-line p-4">
          <p id="no-show-title" className="text-[15px] font-medium">
            Mark {booking.reference} as a no-show?
          </p>
          <p className="mt-1 text-sm text-muted">This can&apos;t be undone.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" autoFocus onClick={() => setConfirmingNoShow(false)} className={buttonClass}>
              Cancel
            </button>
            <button
              type="button"
              disabled={mark.isPending}
              onClick={() => mark.mutate("NO_SHOW")}
              className={dangerClass}
            >
              {mark.isPending ? "Saving…" : "Mark no-show"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={mark.isPending}
            onClick={() => mark.mutate("COMPLETED")}
            className={buttonClass}
          >
            {mark.isPending && mark.variables === "COMPLETED" ? "Saving…" : "Mark completed"}
          </button>
          <button
            type="button"
            disabled={mark.isPending}
            onClick={() => setConfirmingNoShow(true)}
            className={dangerClass}
          >
            Mark no-show
          </button>
        </div>
      )}
      {mark.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(mark.error, "We couldn't update the booking. Try again.")}
        </p>
      )}
    </div>
  );
}

// "Edit allocation" opening the tables, seats, area and kitchen note of a requested or confirmed booking.
// Hotel stays have rooms, not tables.
export function AllocationEditor({ booking }: { booking: BookingDetail }) {
  const [editing, setEditing] = useState(false);
  if ((booking.status !== "REQUESTED" && booking.status !== "CONFIRMED") || booking.stay) return null;

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className={`mt-5 ${buttonClass}`}>
        Edit allocation
      </button>
    );
  }
  return <AllocationForm booking={booking} onDone={() => setEditing(false)} />;
}

function AllocationForm({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const { reservation } = booking;
  const save = useUpdateAllocation(booking.id);
  // Tables at the booking's own time; the booking's tables count as free.
  const options = useRescheduleOptions(booking.id, reservation.date, reservation.startTime);
  const tables = options.data?.tables ?? [];

  const [selected, setSelected] = useState<string[]>(reservation.tableLabels);
  const [seats, setSeats] = useState(() => (reservation.reservedSeats ? String(reservation.reservedSeats) : ""));
  const [area, setArea] = useState(() => reservation.assignedArea ?? "");
  const [kitchenNote, setKitchenNote] = useState(() => booking.specialRequests.kitchenNote ?? "");
  const [seatsError, setSeatsError] = useState("");

  const selectedSeats = tables.filter((t) => selected.includes(t.label)).reduce((sum, t) => sum + t.seats, 0);

  function toggle(label: string) {
    setSelected((current) => (current.includes(label) ? current.filter((l) => l !== label) : [...current, label]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = seats.trim();
    if (trimmed && (!/^\d+$/.test(trimmed) || Number(trimmed) < 1 || Number(trimmed) > 5000)) {
      setSeatsError("Enter a number of seats from 1 to 5,000, or leave it empty.");
      document.getElementById("allocation-seats")?.focus();
      return;
    }
    save.mutate(
      {
        tableLabels: selected,
        reservedSeats: trimmed ? Number(trimmed) : null,
        assignedArea: area.trim() || null,
        kitchenNote: kitchenNote.trim() || null,
      },
      { onSuccess: onDone },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5 rounded-md border border-line p-4">
      <fieldset>
        <legend className="text-sm font-medium">Tables</legend>
        {options.isPending ? (
          <p role="status" className="mt-2 text-sm text-muted">
            Loading tables…
          </p>
        ) : options.isError ? (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {errorMessage(options.error, "We couldn't load the tables.")}
          </p>
        ) : tables.length === 0 ? (
          <p className="mt-2 text-sm text-muted">This branch has no tables set up in Availability.</p>
        ) : (
          <>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {tables.map((t) => {
                const taken = t.status === "TAKEN" && !selected.includes(t.label);
                return (
                  <label
                    key={t.label}
                    className={`flex items-center gap-2.5 rounded-md border border-line px-3 py-2.5 text-[15px] ${
                      taken ? "text-muted" : "cursor-pointer hover:bg-subtle"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(t.label)}
                      disabled={taken}
                      onChange={() => toggle(t.label)}
                      className="size-4 accent-brand"
                    />
                    <span>
                      {t.label} · {t.seats} seats{taken && " · taken"}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-muted">
              {selected.length === 0
                ? "No tables selected."
                : `${selectedSeats} seats for ${reservation.partySize} ${reservation.partySize === 1 ? "guest" : "guests"}.`}
            </p>
          </>
        )}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="allocation-seats" label="Reserved seats" error={seatsError}>
          <input
            {...control("allocation-seats", seatsError)}
            inputMode="numeric"
            className={inputClass}
            value={seats}
            onChange={(e) => {
              setSeats(e.target.value);
              setSeatsError("");
            }}
          />
        </Field>
        <Field id="allocation-area" label="Assigned area">
          <input
            id="allocation-area"
            maxLength={100}
            className={inputClass}
            placeholder="For example: Outdoor terrace"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
        </Field>
      </div>

      <Field id="allocation-kitchen-note" label="Kitchen note">
        <input
          id="allocation-kitchen-note"
          maxLength={1000}
          className={inputClass}
          value={kitchenNote}
          onChange={(e) => setKitchenNote(e.target.value)}
        />
      </Field>

      {save.error && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save the allocation. Try again.")}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={save.isPending} className={primaryClass}>
          {save.isPending ? "Saving…" : "Save allocation"}
        </button>
        <button type="button" onClick={onDone} className={buttonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}

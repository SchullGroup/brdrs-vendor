"use client";

import { useState } from "react";
import { useBusinessWords } from "@/components/business-words";
import { control, Field, inputClass } from "@/components/listing/form-controls";
import { Failed, Tick } from "@/components/parts";
import { Btn, Confirm, Loading, Sheet } from "@/kit/kit";
import {
  useMarkBooking,
  useRescheduleOptions,
  useUpdateAllocation,
  type BookingDetail,
} from "@/lib/api/bookings";
import { firstName } from "./status";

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
 * Closes a confirmed booking once it has started. The backend also waits for the no-show grace
 * period from the booking policies, and says so if it hasn't passed.
 */
export function MarkOutcome({ booking }: { booking: BookingDetail }) {
  const mark = useMarkBooking(booking.id);
  const [confirmingNoShow, setConfirmingNoShow] = useState(false);
  const { date, startTime, timezone } = booking.reservation;
  const [started] = useState(() => nowIn(timezone) >= `${date} ${startTime}`);

  if (booking.status !== "CONFIRMED" || !started) return null;
  const name = firstName(booking.guestName);

  return (
    <div className="mt-6 grid gap-3">
      <p className="k-legend">Did {name} turn up?</p>
      <div className="k-acts">
        <Btn small busy={mark.isPending && mark.variables === "COMPLETED"} disabled={mark.isPending} onClick={() => mark.mutate("COMPLETED")}>
          Yes, mark as done
        </Btn>
        <Btn small kind="soft" disabled={mark.isPending} onClick={() => setConfirmingNoShow(true)}>
          No, a no-show
        </Btn>
      </div>
      <Failed error={mark.error} fallback="We couldn’t update the booking. Try again." />
      <Confirm
        open={confirmingNoShow}
        onClose={() => setConfirmingNoShow(false)}
        title={`Mark ${name} as a no-show?`}
        action="Mark no-show"
        danger
        busy={mark.isPending}
        onConfirm={() => mark.mutate("NO_SHOW", { onSettled: () => setConfirmingNoShow(false) })}
      >
        This closes booking {booking.reference} and can’t be undone. What you keep depends on your no-show policy.
      </Confirm>
    </div>
  );
}

// Opens the tables, seats, area and staff note of a requested or confirmed booking.
// Hotel stays have rooms, not tables.
export function AllocationEditor({ booking }: { booking: BookingDetail }) {
  const [editing, setEditing] = useState(false);
  if ((booking.status !== "REQUESTED" && booking.status !== "CONFIRMED") || booking.stay) return null;

  return (
    <>
      <Btn small kind="soft" onClick={() => setEditing(true)}>Change seating</Btn>
      <Sheet open={editing} onClose={() => setEditing(false)} title={`Where will ${firstName(booking.guestName)} sit?`}>
        <AllocationForm booking={booking} onDone={() => setEditing(false)} />
      </Sheet>
    </>
  );
}

function AllocationForm({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const { reservation } = booking;
  const words = useBusinessWords();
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
    <form onSubmit={handleSubmit} className="k-form gap-6">
      {options.isPending ? (
        <Loading>Loading tables…</Loading>
      ) : options.isError ? (
        <Failed error={options.error} fallback="We couldn’t load the tables." />
      ) : (
        tables.length > 0 && (
          <fieldset>
            <legend className="k-legend">Tables</legend>
            <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {tables.map((t) => {
                const taken = t.status === "TAKEN" && !selected.includes(t.label);
                return <Tick key={t.label} label={t.label} note={taken ? `${t.seats} seats, taken` : `${t.seats} seats`} checked={selected.includes(t.label)} disabled={taken} onChange={() => toggle(t.label)} />;
              })}
            </div>
            <p className="mt-3 text-[15px] text-(--soft)" aria-live="polite">
              {selected.length === 0
                ? "No tables picked yet."
                : `${selectedSeats} seats for ${reservation.partySize} ${reservation.partySize === 1 ? "guest" : "guests"}.`}
            </p>
          </fieldset>
        )
      )}

      <div className="k-two">
        <Field id="allocation-seats" label="Seats to keep" error={seatsError}>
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
        <Field id="allocation-area" label="Area">
          <input
            id="allocation-area"
            maxLength={100}
            className={inputClass}
            placeholder="Terrace, by the rail, front row"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
        </Field>
      </div>

      <Field id="allocation-kitchen-note" label={words.staffNote} hint="Guests don’t see this.">
        <input
          id="allocation-kitchen-note"
          maxLength={1000}
          className={inputClass}
          value={kitchenNote}
          onChange={(e) => setKitchenNote(e.target.value)}
        />
      </Field>

      <Failed error={save.error} fallback="We couldn’t save the seating. Try again." />

      <div className="k-acts">
        <Btn type="submit" busy={save.isPending}>Save seating</Btn>
        <Btn kind="soft" onClick={onDone}>Not now</Btn>
      </div>
    </form>
  );
}

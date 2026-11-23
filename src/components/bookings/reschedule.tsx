"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import {
  addMinutes,
  daySlots,
  lagosDateTime,
  minutesBetween,
  services,
  tablesLabel,
  tableTaken,
  type Slot,
} from "@/lib/availability";
import { isPending } from "@/lib/bookings";
import { formatDate, formatFullDate, formatMoney, formatShortDate, formatTime, lagosDay } from "@/lib/format";
import { lagosDate, useVendorStore, type Booking } from "@/store/vendor-store";
import { total } from "./booking-details";
import { bookingHref, contactFirstName, guests } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const durations = [60, 90, 120, 150, 180];
const bookableDays = 60; // how far ahead a new date can be

// /bookings/reschedule?id=SK-1048
export function ReschedulePage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return <Reschedule key={id} id={id} />;
}

function Reschedule({ id }: { id: string }) {
  const booking = useVendorStore((s) => s.bookings.find((b) => b.id === id));

  if (!booking || !isPending(booking)) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">
          {booking ? "This booking can't be rescheduled" : "Booking not found"}
        </h1>
        <p className="mt-3 text-[15px] text-muted">
          {booking
            ? "Only requests waiting for your decision can be moved to a new time."
            : "Check the link, or find the booking in your bookings."}
        </p>
        <Link href={booking ? bookingHref(booking) : "/bookings"} className={`mt-6 inline-block ${buttonClass}`}>
          {booking ? "Back to booking" : "Back to bookings"}
        </Link>
      </>
    );
  }

  return <RescheduleForm booking={booking} />;
}

const slotLabel = { lunch: "lunch", dinner: "dinner" };

function defaultMessage(booking: Booking, date: string, time: string | null) {
  const when = time ? `at ${time} on ${formatShortDate(date)}` : `on ${formatShortDate(date)}`;
  const { dietary, accessibility, occasion } = booking.requests;
  const requests = dietary || accessibility || occasion ? " Your special requests will stay attached to the booking." : "";
  return `Hi ${contactFirstName(booking)}, we can accommodate your party of ${booking.partySize} ${when}.${requests} Please confirm the new time.`;
}

type Errors = Partial<Record<"time" | "table" | "message", string>>;

function RescheduleForm({ booking }: { booking: Booking }) {
  const router = useRouter();
  const branch = useVendorStore((s) => s.branches.find((b) => b.id === booking.branchId));
  const availability = useVendorStore((s) => s.availability[booking.branchId]);
  const allBookings = useVendorStore((s) => s.bookings);
  const allBlocks = useVendorStore((s) => s.dateBlocks);
  const proposeReschedule = useVendorStore((s) => s.proposeReschedule);

  // A proposal already sent is the starting point for changing it.
  const start = booking.proposal ?? booking;
  const [date, setDate] = useState(() => lagosDay(start.startsAt));
  const [time, setTime] = useState<string | null>(() => (booking.proposal ? formatTime(booking.proposal.startsAt) : null));
  const [duration, setDuration] = useState(() => minutesBetween(start.startsAt, start.endsAt));
  const [tableName, setTableName] = useState(() => start.tables[0]?.name ?? "");
  const [reason, setReason] = useState(() => booking.proposal?.reason ?? "");
  const [notify, setNotify] = useState(() => booking.proposal?.message !== null);
  // null = follow the chosen time; set once the vendor edits the message.
  const [editedMessage, setEditedMessage] = useState<string | null>(() => booking.proposal?.message ?? null);
  const [errors, setErrors] = useState<Errors>({});
  // When the form opened: today's slots before it count as passed.
  const [openedAt] = useState(() => Date.now());

  if (!branch || !availability) return null;

  const branchBookings = allBookings.filter((b) => b.branchId === booking.branchId);
  const slots = daySlots(
    date,
    branch.capacityPerSlot,
    availability,
    branchBookings,
    allBlocks.filter((b) => b.branchId === booking.branchId),
    booking.id,
  );
  const days = [...new Set([...Array.from({ length: bookableDays }, (_, i) => lagosDate(i)), date])].sort();

  // Tables that seat the party on their own. Groups bigger than any table are allocated on the
  // group booking page, so their proposal keeps the current allocation.
  const fitting = availability.tables
    .filter((t) => t.seats >= booking.partySize)
    .sort((a, b) => a.seats - b.seats || a.name.localeCompare(b.name));
  const table = fitting.find((t) => t.name === tableName) ?? fitting[0];
  const tables = table ? [table] : booking.tables;

  const startsAt = time ? lagosDateTime(date, time) : null;
  const endsAt = startsAt ? addMinutes(startsAt, duration) : null;
  const tableBusy = !!(table && startsAt && endsAt && tableTaken(table, startsAt, endsAt, branchBookings, booking.id));
  const message = editedMessage ?? defaultMessage(booking, date, time);
  const firstName = contactFirstName(booking);

  const isCurrent = (slot: Slot) => date === lagosDay(booking.startsAt) && slot.time === formatTime(booking.startsAt);
  const hasPassed = (slot: Slot) => Date.parse(lagosDateTime(date, slot.time)) <= openedAt;
  const canPick = (slot: Slot) =>
    !isCurrent(slot) && !hasPassed(slot) && !slot.blocked && slot.available >= booking.partySize;
  const firstPickable = slots.find(canPick);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: Errors = {};
    if (!startsAt || !endsAt) found.time = "Choose a new time.";
    if (tableBusy) found.table = `${table?.name} is booked at that time. Choose another table.`;
    if (notify && !message.trim()) found.message = `Enter a message to ${firstName}.`;
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0 || !startsAt || !endsAt) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    proposeReschedule(booking.id, {
      startsAt,
      endsAt,
      tables,
      reason: reason.trim(),
      message: notify ? message.trim() : null,
      sentAt: new Date().toISOString(),
    });
    router.push(bookingHref(booking));
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-semibold">Reschedule Booking</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.id} · {booking.name} · {guests(booking.partySize)}
          </p>
        </div>
        <Link href={bookingHref(booking)} className={`shrink-0 ${buttonClass}`}>
          Back to booking
        </Link>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-6">
        {/* Two columns from xl: below that the slot buttons need the full width. */}
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Choose a new time</h2>
              <div className="mt-5 flex flex-col gap-5">
                <Field id="new-date" label="New date">
                  <Select
                    id="new-date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setTime(null); // the slot may not be free on the new date
                    }}
                  >
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {formatFullDate(d)}
                      </option>
                    ))}
                  </Select>
                </Field>

                {slots.length === 0 ? (
                  <p className="text-[15px] text-muted">
                    No slots are set up.{" "}
                    <Link href="/bookings/availability" className="text-brand hover:underline">
                      Manage availability
                    </Link>
                  </p>
                ) : (
                  services
                    .filter((service) => slots.some((s) => s.service === service))
                    .map((service) => (
                      <div key={service}>
                        <p id={`${service}-slots`} className="text-sm font-medium">
                          Available {slotLabel[service]} slots · {guests(booking.partySize)}
                        </p>
                        <div role="group" aria-labelledby={`${service}-slots`} className="mt-3 flex flex-wrap gap-3">
                          {slots
                            .filter((s) => s.service === service)
                            .map((slot) => (
                              <button
                                key={slot.time}
                                type="button"
                                aria-pressed={slot.time === time}
                                // The first free slot takes focus when no time is chosen.
                                aria-invalid={errors.time && slot === firstPickable ? true : undefined}
                                aria-describedby={errors.time ? "time-error" : undefined}
                                disabled={!canPick(slot)}
                                onClick={() => setTime(slot.time)}
                                className={`rounded-md border px-4 py-2 text-[15px] disabled:cursor-not-allowed disabled:text-muted ${
                                  slot.time === time
                                    ? "border-brand bg-brand-soft font-medium text-brand"
                                    : "border-line hover:bg-subtle disabled:hover:bg-transparent"
                                }`}
                              >
                                {slot.time} ·{" "}
                                {isCurrent(slot)
                                  ? "Current"
                                  : slot.blocked
                                    ? "Blocked"
                                    : hasPassed(slot)
                                      ? "Passed"
                                      : `${slot.available} seats`}
                              </button>
                            ))}
                        </div>
                      </div>
                    ))
                )}
                {errors.time && (
                  <p id="time-error" className="-mt-3 text-sm text-red-600">
                    {errors.time}
                  </p>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  {fitting.length > 0 ? (
                    <Field id="table" label="Table" error={errors.table}>
                      <Select
                        {...control("table", errors.table)}
                        value={table?.name}
                        onChange={(e) => setTableName(e.target.value)}
                      >
                        {fitting.map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name} · {t.seats} seats
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <div>
                      <p className="text-sm font-medium">Table</p>
                      <p className="mt-2 text-[15px] text-muted">
                        {booking.group ? "Allocated on the group booking" : "No single table seats this party"}
                      </p>
                    </div>
                  )}
                  <Field id="duration" label="Duration">
                    <Select id="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                      {[...new Set([...durations, duration])]
                        .sort((a, b) => a - b)
                        .map((m) => (
                          <option key={m} value={m}>
                            {m} minutes
                          </option>
                        ))}
                    </Select>
                  </Field>
                </div>

                {startsAt &&
                  (tableBusy ? (
                    <p className="text-sm font-medium text-warning">{table?.name} is booked at that time</p>
                  ) : (
                    <p className="text-sm font-medium text-success">Capacity available</p>
                  ))}

                <Field id="reason" label="Reason for rescheduling">
                  <textarea
                    id="reason"
                    rows={3}
                    className={textareaClass}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
              </div>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Notify the guest</h2>
              <label className="mt-5 flex items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-brand"
                  checked={notify}
                  onChange={(e) => setNotify(e.target.checked)}
                />
                Send email and in-app notification
              </label>
              <div className="mt-5">
                <Field id="message" label={`Message to ${firstName}`} error={errors.message}>
                  <textarea
                    {...control("message", errors.message)}
                    rows={4}
                    disabled={!notify}
                    className={`${textareaClass} disabled:bg-subtle disabled:text-muted`}
                    value={message}
                    onChange={(e) => setEditedMessage(e.target.value)}
                  />
                </Field>
              </div>
              <p className="mt-5 text-sm text-muted">The new time is proposed to the guest before it is confirmed.</p>
            </section>
          </div>

          <div className="flex flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Current reservation</h2>
              <div className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Date: {formatDate(booking.startsAt)}</p>
                <p>
                  Time: {formatTime(booking.startsAt)}–{formatTime(booking.endsAt)}
                </p>
                <p>Table: {booking.tables.length > 0 ? tablesLabel(booking.tables) : "Not assigned yet"}</p>
                <p>Party: {guests(booking.partySize)}</p>
                <p>Value: {formatMoney(total(booking))}</p>
              </div>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Proposed reservation</h2>
              <div aria-live="polite" className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Date: {formatDate(date)}</p>
                <p>Time: {startsAt && endsAt ? `${time}–${formatTime(endsAt)}` : "Choose a time"}</p>
                <p>Table: {tables.length > 0 ? tablesLabel(tables) : "Not assigned yet"}</p>
                {/* The booking's items carry over unchanged, so the price doesn't move. */}
                <p>Price change: {formatMoney(0)}</p>
              </div>
              <div className="mt-5 flex gap-3 rounded-md bg-brand-soft p-4 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <p>The existing request remains unchanged until {firstName} accepts the new time.</p>
              </div>
            </section>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link href={bookingHref(booking)} className={buttonClass}>
            Cancel
          </Link>
          <button type="submit" className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90">
            Send reschedule proposal
          </button>
        </div>
      </form>
    </>
  );
}

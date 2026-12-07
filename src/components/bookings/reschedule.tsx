"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import {
  useProposeReschedule,
  useRescheduleOptions,
  useStayRescheduleOptions,
  type BookingDetail,
  type Stay,
} from "@/lib/api/bookings";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import { formatDate, formatFullDate, formatLongDate, formatMoney, formatShortDate } from "@/lib/format";
import { contactName, LoadBooking } from "./booking-details";
import { addDays, bookingHref, firstName, guests, nights, rooms } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const bookableDays = 60; // how far ahead a new date can be

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
// ("21:00", 90) → "22:30"
function addMinutes(time: string, minutes: number) {
  const total = (toMinutes(time) + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// /bookings/reschedule?id=<booking UUID>
export function ReschedulePage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return (
    <LoadBooking key={id} id={id}>
      {(booking) =>
        !booking.decision.allowedActions.includes("RESCHEDULE") ? (
          <>
            <h1 className="text-[30px] leading-none font-semibold">This booking can&apos;t be rescheduled</h1>
            <p className="mt-3 text-[15px] text-muted">
              Only requests and confirmed bookings can be moved to a new time.
            </p>
            <Link href={bookingHref(booking)} className={`mt-6 inline-block ${buttonClass}`}>
              Back to booking
            </Link>
          </>
        ) : booking.stay ? (
          <StayRescheduleForm booking={booking} stay={booking.stay} />
        ) : (
          <RescheduleForm booking={booking} />
        )
      }
    </LoadBooking>
  );
}

function defaultMessage(booking: BookingDetail, date: string, time: string | null) {
  const when = time ? `at ${time} on ${formatShortDate(date)}` : `on ${formatShortDate(date)}`;
  const { dietary, accessibility, occasionAndNotes } = booking.specialRequests;
  const requests =
    dietary || accessibility || occasionAndNotes ? " Your special requests will stay attached to the booking." : "";
  return `Hi ${firstName(contactName(booking))}, we can accommodate your party of ${booking.partySize} ${when}.${requests} Please confirm the new time.`;
}

type Errors = Partial<Record<"time" | "message", string>>;

function RescheduleForm({ booking }: { booking: BookingDetail }) {
  const router = useRouter();
  const me = useMe();
  const propose = useProposeReschedule(booking.id);
  const { reservation } = booking;
  // A proposal already sent is the starting point for changing it.
  const proposal = booking.pendingReschedule;

  const [date, setDate] = useState(() => proposal?.proposedDate.slice(0, 10) ?? reservation.date);
  const [time, setTime] = useState<string | null>(() => proposal?.startTime ?? null);
  const [duration, setDuration] = useState(
    () => proposal?.durationMinutes ?? (toMinutes(reservation.endTime) - toMinutes(reservation.startTime) + 1440) % 1440,
  );
  // "" = the tables the backend suggests.
  const [tableChoice, setTableChoice] = useState(() =>
    proposal?.tableLabels.length === 1 ? proposal.tableLabels[0] : "",
  );
  const [reason, setReason] = useState(() => proposal?.reason ?? "");
  const [notify, setNotify] = useState(() => proposal?.notifyGuest ?? true);
  // null = follow the chosen time; set once the vendor edits the message.
  const [editedMessage, setEditedMessage] = useState<string | null>(() => proposal?.message ?? null);
  const [errors, setErrors] = useState<Errors>({});
  // The vendor's clock when the form opened: today's slots before it count as passed.
  const [openedAt] = useState(() =>
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: reservation.timezone,
    }).format(new Date()),
  );

  const options = useRescheduleOptions(booking.id, date, time);
  // While another date or time loads, the last answer stays up but can't be acted on.
  const current = options.data && !options.isPlaceholderData ? options.data : null;
  const slots = options.data?.slots ?? [];
  const days = [...new Set([...Array.from({ length: bookableDays }, (_, i) => addDays(me.today, i)), date])].sort();

  // Single free tables that seat the party; otherwise the backend's suggestion (which may join tables).
  const tables = current?.tables ?? [];
  const suggested = current?.suggestedTables ?? [];
  const fitting = tables
    .filter((t) => t.status === "AVAILABLE" && t.seats >= booking.partySize)
    .sort((a, b) => a.seats - b.seats);
  const chosenTable = fitting.some((t) => t.label === tableChoice) ? tableChoice : "";
  const proposedTables = chosenTable ? [chosenTable] : suggested;

  const durations = [...new Set([...(options.data?.durations ?? []), duration])].sort((a, b) => a - b);
  const message = editedMessage ?? defaultMessage(booking, date, time);
  const name = firstName(contactName(booking));

  const hasPassed = (slotTime: string) => date < me.today || (date === me.today && slotTime <= openedAt);
  const canPick = (slot: (typeof slots)[number]) => !slot.isCurrent && !hasPassed(slot.time) && slot.fits;
  const firstPickable = slots.find(canPick);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: Errors = {};
    if (!time) found.time = "Choose a new time.";
    if (notify && !message.trim()) found.message = `Enter a message to ${name}.`;
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0 || !time) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    propose.mutate(
      {
        date,
        startTime: time,
        durationMinutes: duration,
        tableLabels: chosenTable ? [chosenTable] : undefined,
        reason: reason.trim() || undefined,
        notifyGuest: notify,
        message: notify ? message.trim() : undefined,
      },
      { onSuccess: () => router.push(bookingHref(booking)) },
    );
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-semibold">Reschedule Booking</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.reference} · {booking.guestName} · {guests(booking.partySize)}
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

                {options.isError ? (
                  <div role="alert">
                    <p className="text-[15px]">{errorMessage(options.error, "We couldn't load the free slots.")}</p>
                    <button type="button" onClick={() => options.refetch()} className={`mt-3 ${buttonClass}`}>
                      Try again
                    </button>
                  </div>
                ) : !options.data ? (
                  <p role="status" className="text-[15px] text-muted">
                    Loading free slots…
                  </p>
                ) : slots.length === 0 ? (
                  <p className="text-[15px] text-muted">
                    No slots are set up.{" "}
                    <Link href="/bookings/availability" className="text-brand hover:underline">
                      Manage availability
                    </Link>
                  </p>
                ) : (
                  <div>
                    <p id="slots-label" className="text-sm font-medium">
                      Available slots · {guests(booking.partySize)}
                    </p>
                    <div role="group" aria-labelledby="slots-label" className="mt-3 flex flex-wrap gap-3">
                      {slots.map((slot) => (
                        <button
                          key={slot.time}
                          type="button"
                          aria-pressed={slot.time === time}
                          // The first free slot takes focus when no time is chosen.
                          aria-invalid={errors.time && slot === firstPickable ? true : undefined}
                          aria-describedby={errors.time ? "time-error" : undefined}
                          disabled={!canPick(slot) || options.isPlaceholderData}
                          onClick={() => {
                            setTime(slot.time);
                            setErrors((e) => ({ ...e, time: undefined }));
                          }}
                          className={`rounded-md border px-4 py-2 text-[15px] disabled:cursor-not-allowed disabled:text-muted ${
                            slot.time === time
                              ? "border-brand bg-brand-soft font-medium text-brand"
                              : "border-line hover:bg-subtle disabled:hover:bg-transparent"
                          }`}
                        >
                          {slot.time} ·{" "}
                          {slot.isCurrent
                            ? "Current"
                            : hasPassed(slot.time)
                              ? "Passed"
                              : slot.seatsAvailable === 0
                                ? "Full"
                                : `${slot.seatsAvailable} seats`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {errors.time && (
                  <p id="time-error" className="-mt-3 text-sm text-red-600">
                    {errors.time}
                  </p>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  {time && current && fitting.length + suggested.length > 0 ? (
                    <Field id="table" label="Table">
                      <Select id="table" value={chosenTable} onChange={(e) => setTableChoice(e.target.value)}>
                        {suggested.length > 0 && <option value="">Suggested: {suggested.join(" + ")}</option>}
                        {fitting.map((t) => (
                          <option key={t.label} value={t.label}>
                            {t.label} · {t.seats} seats
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <div>
                      <p className="text-sm font-medium">Table</p>
                      <p className="mt-2 text-[15px] text-muted">
                        {!time
                          ? "Choose a time to see free tables"
                          : !current
                            ? "Checking tables…"
                            : tables.length === 0
                              ? "No tables are set up"
                              : "No free table seats this party"}
                      </p>
                    </div>
                  )}
                  <Field id="duration" label="Duration">
                    <Select id="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                      {durations.map((m) => (
                        <option key={m} value={m}>
                          {m} minutes
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                {time && current?.availability && (
                  <p
                    className={`text-sm font-medium ${current.availability.available ? "text-success" : "text-warning"}`}
                  >
                    {current.availability.available
                      ? current.availability.headline
                      : `${current.availability.headline}. ${current.availability.message}`}
                  </p>
                )}

                <Field id="reason" label="Reason for rescheduling">
                  <textarea
                    id="reason"
                    rows={3}
                    maxLength={500}
                    className={textareaClass}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
              </div>
            </section>

            <NotifyGuest
              name={name}
              notify={notify}
              onNotify={setNotify}
              message={message}
              onMessage={setEditedMessage}
              error={errors.message}
              note="The new time is proposed to the guest before it is confirmed."
            />
          </div>

          <div className="flex flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Current reservation</h2>
              <div className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Date: {formatDate(reservation.date)}</p>
                <p>
                  Time: {reservation.startTime}–{reservation.endTime}
                </p>
                <p>
                  Table: {reservation.tableLabels.length > 0 ? reservation.tableLabels.join(" + ") : "Not assigned yet"}
                </p>
                <p>Party: {guests(booking.partySize)}</p>
                <p>Value: {formatMoney(booking.totalAmount, booking.currency)}</p>
              </div>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Proposed reservation</h2>
              <div aria-live="polite" className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Date: {formatDate(date)}</p>
                <p>Time: {time ? `${time}–${addMinutes(time, duration)}` : "Choose a time"}</p>
                <p>Table: {time && proposedTables.length > 0 ? proposedTables.join(" + ") : "Not assigned yet"}</p>
                {/* The booking's items carry over unchanged, so the price doesn't move. */}
                <p>Price change: {formatMoney(0, booking.currency)}</p>
              </div>
              <div className="mt-5 flex gap-3 rounded-md bg-brand-soft p-4 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <p>
                  The existing {booking.status === "REQUESTED" ? "request" : "booking"} remains unchanged until {name}{" "}
                  accepts the new time.
                </p>
              </div>
            </section>
          </div>
        </div>

        {propose.error && (
          <p role="alert" className="mt-6 text-right text-sm text-red-600">
            {errorMessage(propose.error, "We couldn't send the proposal. Try again.")}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link href={bookingHref(booking)} className={buttonClass}>
            Cancel
          </Link>
          <button
            type="submit"
            disabled={propose.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {propose.isPending ? "Sending…" : "Send reschedule proposal"}
          </button>
        </div>
      </form>
    </>
  );
}

function NotifyGuest({
  name,
  notify,
  onNotify,
  message,
  onMessage,
  error,
  note,
}: {
  name: string;
  notify: boolean;
  onNotify: (notify: boolean) => void;
  message: string;
  onMessage: (message: string) => void;
  error: string | undefined;
  note: string;
}) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Notify the guest</h2>
      <label className="mt-5 flex items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-brand"
          checked={notify}
          onChange={(e) => onNotify(e.target.checked)}
        />
        Send email and in-app notification
      </label>
      <div className="mt-5">
        <Field id="message" label={`Message to ${name}`} error={error}>
          <textarea
            {...control("message", error)}
            rows={4}
            maxLength={1500}
            disabled={!notify}
            className={`${textareaClass} disabled:bg-subtle disabled:text-muted`}
            value={message}
            onChange={(e) => onMessage(e.target.value)}
          />
        </Field>
      </div>
      <p className="mt-5 text-sm text-muted">{note}</p>
    </section>
  );
}

const longestStay = 30; // nights offered after the check-in
// ("2026-10-07", "2026-10-09") → 2
const nightsBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

// A hotel stay moves to new check-in and check-out dates; its room type and rooms stay the same.
function StayRescheduleForm({ booking, stay }: { booking: BookingDetail; stay: Stay }) {
  const router = useRouter();
  const me = useMe();
  const propose = useProposeReschedule(booking.id);
  // A proposal already sent is the starting point for changing it.
  const proposal = booking.pendingReschedule;
  const [checkIn, setCheckIn] = useState(() => proposal?.proposedDate.slice(0, 10) ?? stay.checkInDate);
  const [checkOut, setCheckOut] = useState(
    () => proposal?.proposedCheckOutDate?.slice(0, 10) ?? stay.checkOutDate,
  );
  const [reason, setReason] = useState(() => proposal?.reason ?? "");
  const [notify, setNotify] = useState(() => proposal?.notifyGuest ?? true);
  // null = follow the chosen dates; set once the vendor edits the message.
  const [editedMessage, setEditedMessage] = useState<string | null>(() => proposal?.message ?? null);
  const [errors, setErrors] = useState<Errors & { dates?: string }>({});

  const options = useStayRescheduleOptions(booking.id, checkIn, checkOut);
  // While other dates load, the last answer stays up but can't be acted on.
  const current = options.data && !options.isPlaceholderData ? options.data : null;
  const length = nightsBetween(checkIn, checkOut);
  const name = firstName(contactName(booking));
  const message =
    editedMessage ??
    `Hi ${name}, we can host you from ${formatShortDate(checkIn)} to ${formatShortDate(checkOut)} (${nights(length)}). Please confirm the new dates.`;

  const checkInDays = [...new Set([...Array.from({ length: bookableDays }, (_, i) => addDays(me.today, i)), checkIn])].sort();
  const checkOutDays = [
    ...new Set([...Array.from({ length: longestStay }, (_, i) => addDays(checkIn, i + 1)), checkOut]),
  ].sort();
  const unchanged = checkIn === stay.checkInDate && checkOut === stay.checkOutDate;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: typeof errors = {};
    if (unchanged) found.dates = "Choose new dates.";
    if (notify && !message.trim()) found.message = `Enter a message to ${name}.`;
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    propose.mutate(
      {
        date: checkIn,
        checkOutDate: checkOut,
        startTime: booking.reservation.startTime,
        reason: reason.trim() || undefined,
        notifyGuest: notify,
        message: notify ? message.trim() : undefined,
      },
      { onSuccess: () => router.push(bookingHref(booking)) },
    );
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-semibold">Reschedule Stay</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.reference} · {booking.guestName} · {rooms(stay)}
          </p>
        </div>
        <Link href={bookingHref(booking)} className={`shrink-0 ${buttonClass}`}>
          Back to booking
        </Link>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-6">
        {/* Two columns from xl: below that the nights list needs the full width. */}
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Choose new dates</h2>
              <div className="mt-5 flex flex-col gap-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="check-in" label="Check-in" error={errors.dates}>
                    <Select
                      {...control("check-in", errors.dates)}
                      value={checkIn}
                      onChange={(e) => {
                        const next = e.target.value;
                        // Keep the length of stay.
                        setCheckOut(addDays(next, length));
                        setCheckIn(next);
                        setErrors((x) => ({ ...x, dates: undefined }));
                      }}
                    >
                      {checkInDays.map((d) => (
                        <option key={d} value={d}>
                          {formatFullDate(d)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field id="check-out" label="Check-out">
                    <Select
                      id="check-out"
                      value={checkOut}
                      onChange={(e) => {
                        setCheckOut(e.target.value);
                        setErrors((x) => ({ ...x, dates: undefined }));
                      }}
                    >
                      {checkOutDays.map((d) => (
                        <option key={d} value={d}>
                          {formatFullDate(d)} · {nights(nightsBetween(checkIn, d))}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                {options.isError ? (
                  <div role="alert">
                    <p className="text-[15px]">{errorMessage(options.error, "We couldn't check the rooms.")}</p>
                    <button type="button" onClick={() => options.refetch()} className={`mt-3 ${buttonClass}`}>
                      Try again
                    </button>
                  </div>
                ) : !options.data ? (
                  <p role="status" className="text-[15px] text-muted">
                    Checking the rooms…
                  </p>
                ) : (
                  <div aria-live="polite">
                    <p
                      className={`text-sm font-medium ${options.data.availability.available ? "text-success" : "text-warning"}`}
                    >
                      {options.data.availability.available
                        ? options.data.availability.headline
                        : `${options.data.availability.headline}. ${options.data.availability.message}`}
                    </p>
                    <p id="nights-label" className="mt-5 text-sm font-medium">
                      {options.data.roomType} free each night · {stay.rooms} needed
                    </p>
                    <ul aria-labelledby="nights-label" className="mt-3 flex flex-col gap-2 text-[15px]">
                      {options.data.nightly.map((n) => (
                        <li key={n.date} className="flex justify-between gap-4 rounded-md border border-line px-4 py-2.5">
                          <span>{formatFullDate(n.date)}</span>
                          <span className={n.fits ? "" : "font-medium text-warning"}>
                            {n.blocked ? "Blocked" : `${n.roomsAvailable} free`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <Field id="reason" label="Reason for rescheduling">
                  <textarea
                    id="reason"
                    rows={3}
                    maxLength={500}
                    className={textareaClass}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
              </div>
            </section>

            <NotifyGuest
              name={name}
              notify={notify}
              onNotify={setNotify}
              message={message}
              onMessage={setEditedMessage}
              error={errors.message}
              note="The new dates are proposed to the guest before they are confirmed."
            />
          </div>

          <div className="flex flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Current stay</h2>
              <div className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Check-in: {formatLongDate(stay.checkInDate)}</p>
                <p>Check-out: {formatLongDate(stay.checkOutDate)}</p>
                <p>Length: {nights(stay.nights)}</p>
                <p>Rooms: {rooms(stay)}</p>
                <p>Value: {formatMoney(booking.totalAmount, booking.currency)}</p>
              </div>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Proposed stay</h2>
              <div aria-live="polite" className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Check-in: {formatLongDate(checkIn)}</p>
                <p>Check-out: {formatLongDate(checkOut)}</p>
                <p>Length: {nights(length)}</p>
                {/* The backend keeps the booking's items, so the price doesn't move. */}
                <p>Price change: {formatMoney(0, booking.currency)}</p>
              </div>
              <div className="mt-5 flex gap-3 rounded-md bg-brand-soft p-4 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <p>
                  The existing {booking.status === "REQUESTED" ? "request" : "booking"} remains unchanged until {name}{" "}
                  accepts the new dates.
                </p>
              </div>
            </section>
          </div>
        </div>

        {propose.error && (
          <p role="alert" className="mt-6 text-right text-sm text-red-600">
            {errorMessage(propose.error, "We couldn't send the proposal. Try again.")}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link href={bookingHref(booking)} className={buttonClass}>
            Cancel
          </Link>
          <button
            type="submit"
            disabled={propose.isPending || !current?.availability.available}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {propose.isPending ? "Sending…" : "Send reschedule proposal"}
          </button>
        </div>
      </form>
    </>
  );
}

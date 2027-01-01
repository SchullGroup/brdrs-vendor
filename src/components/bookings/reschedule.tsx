"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { useBusinessWords } from "@/components/business-words";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Split, Tick } from "@/components/parts";
import { Btn, Card, Empty, Lines, Notice, Page, PickOne } from "@/kit/kit";
import {
  offeredTotal,
  useProposeReschedule,
  useRescheduleOptions,
  useStayRescheduleOptions,
  type BookingDetail,
  type Stay,
} from "@/lib/api/bookings";
import { useMe } from "@/lib/api/me";
import { formatFullDate, formatList, formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useAllowed } from "./booking-actions";
import { contactName, LoadBooking } from "./booking-details";
import { addDays, bookingHref, firstName, guests, nights, rooms } from "./status";

// The days a booking can move to: the next two months, or a month past the day they have now if that's later.
function movableDays(today: string, now: string, picked: string) {
  const ahead = LIVE ? Math.max(60, nightsBetween(today, now) + 30) : 60;
  return [...new Set([...Array.from({ length: ahead }, (_, i) => addDays(today, i)), picked])].sort();
}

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
      {(booking) => <Reschedule booking={booking} />}
    </LoadBooking>
  );
}
function Reschedule({ booking }: { booking: BookingDetail }) {
  if (!useAllowed(booking).includes("RESCHEDULE"))
    return (
      <Page back={{ to: bookingHref(booking), label: booking.guestName }} title="Offer a new time">
        <Empty title="This booking can’t be moved" actions={<Btn to={bookingHref(booking)}>Back to the booking</Btn>}>
          {booking.status === "REQUESTED" || booking.status === "CONFIRMED" ? "What they booked has a fixed date, or your role can’t change bookings." : "Only requests and confirmed bookings can move to a new time."}
        </Empty>
      </Page>
    );
  return booking.stay ? <StayRescheduleForm booking={booking} stay={booking.stay} /> : <RescheduleForm booking={booking} />;
}

function defaultMessage(booking: BookingDetail, date: string, time: string | null) {
  const when = time ? `at ${time} on ${formatLongDate(date)}` : `on ${formatLongDate(date)}`;
  const { dietary, accessibility, occasionAndNotes } = booking.specialRequests;
  const requests =
    dietary || accessibility || occasionAndNotes ? " We’ll keep your notes with the booking." : "";
  return `Hi ${firstName(contactName(booking))}, we have room for ${guests(booking.partySize)} ${when}.${requests} Does that work for you?`;
}

type Errors = Partial<Record<"time" | "message", string>>;

function RescheduleForm({ booking }: { booking: BookingDetail }) {
  const router = useRouter();
  const me = useMe();
  const propose = useProposeReschedule(booking.id);
  const { reservation } = booking;
  const seats = useBusinessWords().space === "table" ? ["seat", "seats"] : ["place", "places"];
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
  const [notify, setNotify] = useState(() => LIVE || (proposal?.notifyGuest ?? true));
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
  const days = movableDays(me.today, reservation.date, date);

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
    <Page back={{ to: bookingHref(booking), label: booking.guestName }} title={`Offer ${name} another time`} intro={`${booking.reference}, ${guests(booking.partySize)}. The booking stays as it is until ${name} accepts.`}>
      <form noValidate onSubmit={handleSubmit}>
        <Split
          aside={
            <Compare
              value={booking}
              rows={[
                { label: "Date", now: formatLongDate(reservation.date), next: formatLongDate(date) },
                { label: "Time", now: `${reservation.startTime} to ${reservation.endTime}`, next: time ? `${time} to ${addMinutes(time, duration)}` : "Pick a time" },
                ...(tables.length || reservation.tableLabels.length ? [{ label: "Table", now: formatList(reservation.tableLabels) || "Not picked", next: (time && formatList(proposedTables)) || "Not picked" }] : []),
              ]}
            />
          }
        >
          <Group title="Pick a new time">
            <div className="k-form gap-6">
              <Field id="new-date" label="Date">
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

              <Loaded query={options} what="free times">
                {() =>
                  slots.length === 0 ? (
                    <Notice title="No times are set up" actions={<Btn small kind="white" to="/bookings/availability">Set your times</Btn>}>
                      Add the times you take bookings and they show up here.
                    </Notice>
                  ) : (
                    <div>
                      <p id="slots-label" className="k-legend">
                        Time
                      </p>
                      <div role="group" aria-labelledby="slots-label" className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2.5">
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
                            className="k-pill rounded-[18px]! px-4! py-3! text-left disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <span className="font-display block text-xl leading-tight font-extrabold tracking-[-0.03em] tabular-nums">{slot.time}</span>
                            <span className="block text-sm font-medium opacity-75">
                              {slot.isCurrent
                                ? "Booked now"
                                : hasPassed(slot.time)
                                  ? "Passed"
                                  : slot.seatsAvailable === null
                                    ? "Free"
                                    : slot.seatsAvailable === 0
                                    ? "Full"
                                    : `${slot.seatsAvailable} ${seats[slot.seatsAvailable === 1 ? 0 : 1]}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                }
              </Loaded>
              {errors.time && (
                <p id="time-error" className="-mt-3 text-sm font-semibold text-(--bad)">
                  {errors.time}
                </p>
              )}

              <div className="k-two">
                {time && current && fitting.length + suggested.length > 0 && (
                  <Field id="table" label="Table">
                    <Select id="table" value={chosenTable} onChange={(e) => setTableChoice(e.target.value)}>
                      {suggested.length > 0 && <option value="">Suggested: {formatList(suggested)}</option>}
                      {fitting.map((t) => (
                        <option key={t.label} value={t.label}>
                          {t.label}, {t.seats} seats
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {(!LIVE || durations.length > 1) && (
                  <Field id="duration" label="How long">
                    <Select id="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                      {durations.map((m) => (
                        <option key={m} value={m}>
                          {lasting(m)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </div>

              {time && current?.availability && (
                <Notice tone={current.availability.available ? "good" : "warn"} title={current.availability.headline}>
                  {current.availability.message}
                </Notice>
              )}
              <Reason value={reason} onChange={setReason} />
            </div>
          </Group>

          <NotifyGuest name={name} notify={notify} onNotify={setNotify} message={message} onMessage={setEditedMessage} error={errors.message} />
          <SendRow booking={booking} error={propose.error} busy={propose.isPending} />
        </Split>
      </form>
    </Page>
  );
}

// 90 → "1 hour 30 minutes"
function lasting(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} ${hours === 1 ? "hour" : "hours"}`, rest && `${rest} minutes`].filter(Boolean).join(" ");
}

/** What they have now, and what they're being offered. `total` is the new price, for a stay that gets longer or shorter. */
function Compare({ value, rows, total = value.totalAmount, typing }: { value: BookingDetail; rows: { label: string; now: string; next: string }[]; total?: number; /** They chose to set a price and haven't yet. */ typing?: boolean }) {
  const cash = (n: number) => formatMoney(n, value.currency), more = total - value.totalAmount, name = firstName(contactName(value));
  return (
    <>
      <Card title="What you’re offering">
        <div aria-live="polite">
          <Lines
            rows={rows.map((r) => ({ label: r.label, value: <span className={r.now === r.next ? "" : "text-(--ink)"}>{r.next}</span> }))}
            total={{ label: "Price", value: typing ? "Not set yet" : cash(total) }}
          />
          <p className="mt-4 text-[15px] text-(--soft)">
            {typing ? "Enter your price for the whole stay." : !more ? (LIVE ? "The price stays the same." : "The same as they paid.") : LIVE ? (more > 0 ? `${name} pays the difference when they accept, with BRDRS’s service fee on it.` : `The difference goes back to ${name} when they accept.`) : more > 0 ? `${name} pays ${cash(more)} more when they accept.` : `${cash(-more)} goes back to ${name} when they accept.`}
          </p>
        </div>
      </Card>
      <Group title="What they have now">
        <Lines rows={rows.map((r) => ({ label: r.label, value: r.now }))} total={{ label: "Price", value: cash(value.totalAmount) }} />
      </Group>
    </>
  );
}

/** A longer or shorter stay: the vendor decides what it costs, and the guest sees it before they say yes. `usual` is what the listing charges for those nights. */
type Pricing = "keep" | "nights" | "own";
function NewPrice({ booking, stay, length, usual, way, onWay, own, onOwn, error }: { booking: BookingDetail; stay: Stay; length: number; usual: number | undefined; way: Pricing; onWay: (way: Pricing) => void; own: string; onOwn: (own: string) => void; error?: string }) {
  const cash = (n: number) => formatMoney(n, booking.currency), more = length > stay.nights, count = Math.abs(length - stay.nights);
  return (
    <Group title="Does the price change?" note={`That’s ${nights(count)} ${more ? "more" : "fewer"}. It’s up to you, and ${firstName(contactName(booking))} sees the price before they accept.`}>
      <PickOne
        label="What the new dates cost"
        value={way}
        onPick={onWay}
        items={[
          { id: "nights", title: "Change it with the nights", note: usual !== undefined ? `What your listing charges for ${nights(length)}` : `${nights(length)} at ${Number.isInteger(perNight(booking, stay)) ? "" : "about "}${cash(Math.round(perNight(booking, stay)))} a night`, end: cash(usual ?? byNight(booking, stay, length)) },
          { id: "keep", title: "Keep it the same", note: more ? "The extra time is on you" : "Nothing goes back to them", end: cash(booking.totalAmount) },
          { id: "own", title: "Set a price", note: "For the whole stay" },
        ]}
      />
      {way === "own" && (
        <div className="mt-4 max-w-sm">
          <Field id="own-price" label={`Price for ${nights(length)}, in ${booking.currency}`} error={error}>
            <input {...control("own-price", error)} inputMode="numeric" className={inputClass} value={own ? Number(own).toLocaleString("en-GB") : ""} onChange={(e) => onOwn(e.target.value.replace(/\D/g, "").slice(0, 9))} />
          </Field>
        </div>
      )}
    </Group>
  );
}
const perNight = (b: BookingDetail, stay: Stay) => b.totalAmount / Math.max(1, stay.nights);
const byNight = (b: BookingDetail, stay: Stay, length: number) => Math.round(perNight(b, stay) * length);

const Reason = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <Field id="reason" label="Reason (optional)" hint="For your own records.">
    <textarea id="reason" rows={2} maxLength={500} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
  </Field>
);

const SendRow = ({ booking, error, busy, disabled }: { booking: BookingDetail; error: unknown; busy: boolean; disabled?: boolean }) => (
  <div className="k-form">
    <Failed error={error} fallback="We couldn’t send your offer. Try again." />
    <div className="k-acts">
      <Btn type="submit" busy={busy} disabled={disabled}>Send the offer</Btn>
      <Btn kind="soft" to={bookingHref(booking)}>Not now</Btn>
    </div>
  </div>
);

function NotifyGuest({
  name,
  notify,
  onNotify,
  message,
  onMessage,
  error,
}: {
  name: string;
  notify: boolean;
  onNotify: (notify: boolean) => void;
  message: string;
  onMessage: (message: string) => void;
  error: string | undefined;
}) {
  return (
    <Group title={`Tell ${name}`}>
      <div className="k-form">
        {!LIVE && <Tick label="Send it by email and in the app" checked={notify} onChange={(e) => onNotify(e.target.checked)} />}
        <Field id="message" label={`Message to ${name}`} error={error} hint={LIVE ? "Sent by email and in the app." : undefined}>
          <textarea
            {...control("message", error)}
            rows={4}
            maxLength={1500}
            disabled={!notify}
            className={inputClass}
            value={message}
            onChange={(e) => onMessage(e.target.value)}
          />
        </Field>
      </div>
    </Group>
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
  const [notify, setNotify] = useState(() => LIVE || (proposal?.notifyGuest ?? true));
  // null = follow the chosen dates; set once the vendor edits the message.
  const [editedMessage, setEditedMessage] = useState<string | null>(() => proposal?.message ?? null);
  const [errors, setErrors] = useState<Errors & { dates?: string; price?: string }>({});
  // An offer already sent keeps the price it was sent with.
  const offered = offeredTotal(booking);
  const [way, setWay] = useState<Pricing>(() => (!proposal?.proposedCheckOutDate ? "nights" : offered === null ? "keep" : offered === byNight(booking, stay, nightsBetween(proposal.proposedDate.slice(0, 10), proposal.proposedCheckOutDate.slice(0, 10))) ? "nights" : "own"));
  const [own, setOwn] = useState(() => (offered ? String(offered) : ""));

  const options = useStayRescheduleOptions(booking.id, checkIn, checkOut);
  // While other dates load, the last answer stays up but can't be acted on.
  const current = options.data && !options.isPlaceholderData ? options.data : null;
  const length = nightsBetween(checkIn, checkOut);
  const name = firstName(contactName(booking));
  const usual = current?.usualPrice === undefined ? undefined : Number(current.usualPrice);
  const total = length === stay.nights || way === "keep" ? booking.totalAmount : way === "nights" ? (usual ?? byNight(booking, stay, length)) : Number(own) || booking.totalAmount;
  const typing = length !== stay.nights && way === "own" && !Number(own);
  const message =
    editedMessage ??
    `Hi ${name}, we can host you from ${formatLongDate(checkIn)} to ${formatLongDate(checkOut)} (${nights(length)}).${length === stay.nights || typing ? "" : total === booking.totalAmount ? (LIVE ? " The price stays the same." : ` The price stays at ${formatMoney(total, booking.currency)}.`) : ` That comes to ${formatMoney(total, booking.currency)}${LIVE ? ", before BRDRS’s service fee" : ""}.`} Do those dates work for you?`;

  const checkInDays = movableDays(me.today, stay.checkInDate, checkIn);
  const checkOutDays = [
    ...new Set([...Array.from({ length: longestStay }, (_, i) => addDays(checkIn, i + 1)), checkOut]),
  ].sort();
  const unchanged = checkIn === stay.checkInDate && checkOut === stay.checkOutDate;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: typeof errors = {};
    if (unchanged) found.dates = "Choose new dates.";
    if (typing) found.price = "Enter the price for the whole stay.";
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
        totalAmount: length === stay.nights || (!LIVE && total === booking.totalAmount) ? undefined : total,
        startTime: booking.reservation.startTime,
        reason: reason.trim() || undefined,
        notifyGuest: notify,
        message: notify ? message.trim() : undefined,
      },
      { onSuccess: () => router.push(bookingHref(booking)) },
    );
  }

  return (
    <Page back={{ to: bookingHref(booking), label: booking.guestName }} title={`Offer ${name} other dates`} intro={`${booking.reference}, ${rooms(stay)}. The booking stays as it is until ${name} accepts.`}>
      <form noValidate onSubmit={handleSubmit}>
        <Split
          aside={
            <Compare
              value={booking}
              total={total}
              typing={typing}
              rows={[
                { label: "Check-in", now: formatLongDate(stay.checkInDate), next: formatLongDate(checkIn) },
                { label: "Check-out", now: formatLongDate(stay.checkOutDate), next: formatLongDate(checkOut) },
                { label: "Length", now: nights(stay.nights), next: nights(length) },
              ]}
            />
          }
        >
          <Group title="Pick new dates">
            <div className="k-form gap-6">
              <div className="k-two">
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
                        {formatFullDate(d)}, {nights(nightsBetween(checkIn, d))}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Loaded query={options} what="your rooms">
                {({ availability, nightly, roomType }) => (
                  <div aria-live="polite" className="k-form">
                    <Notice tone={availability.available ? "good" : "warn"} title={availability.headline}>{availability.message}</Notice>
                    <Lines
                      rows={nightly.map((n) => ({
                        label: formatFullDate(n.date),
                        value: <span className={n.fits ? "" : "text-(--warn)"}>{n.blocked ? (LIVE ? "None free" : "Blocked") : n.roomsAvailable === null ? "Free" : `${n.roomsAvailable} free`}</span>,
                      }))}
                    />
                    <p className="text-[15px] text-(--soft)">{roomType} on each night. This booking needs {stay.rooms}.</p>
                  </div>
                )}
              </Loaded>
              <Reason value={reason} onChange={setReason} />
            </div>
          </Group>

          {length !== stay.nights && (
            <NewPrice booking={booking} stay={stay} length={length} usual={usual} way={way} onWay={(x) => { setWay(x); setErrors((e) => ({ ...e, price: undefined })); }} own={own} onOwn={(x) => { setOwn(x); setErrors((e) => ({ ...e, price: undefined })); }} error={errors.price} />
          )}

          <NotifyGuest name={name} notify={notify} onNotify={setNotify} message={message} onMessage={setEditedMessage} error={errors.message} />
          <SendRow booking={booking} error={propose.error} busy={propose.isPending} disabled={!current?.availability.available} />
        </Split>
      </form>
    </Page>
  );
}

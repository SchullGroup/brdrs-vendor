"use client";

import { useState } from "react";
import { useBusinessWords } from "@/components/business-words";
import { control, Field, inputClass } from "@/components/listing/form-controls";
import { Failed, Tick } from "@/components/parts";
import { Btn, Confirm, Lines, Loading, Notice, PickOne, Sheet, TextArea } from "@/kit/kit";
import { hasCode } from "@/lib/api/client";
import { useCan, useMe } from "@/lib/api/me";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import {
  useCancelBooking,
  useMarkBooking,
  useRescheduleOptions,
  useUpdateAllocation,
  type BookingDetail,
  type BookingListItem,
} from "@/lib/api/bookings";
import { firstName } from "./status";

// "2026-10-09 19:30" for now at the business, to compare with a booking's date and start time. The day is the
// portal's own "today" (/vendor/me), so this never disagrees with the date in the top bar.
export function nowIn(timeZone: string, today: string) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(new Date());
  return `${today} ${time}`;
}

/** Something from a shop: it has no time or number of guests, and can be handed over straight away. */
export const isOrder = (b: Pick<BookingListItem, "kind">) => b.kind === "SHOP";
/** The same, for pages about everything a business sells. */
export const useOrders = () => useMe().vendor.type === "SHOP" && LIVE;

/** Whether it comes with a table or seats to choose. */
export const isSeated = ({ kind }: Pick<BookingListItem, "kind">) => !kind || kind === "RESTAURANT" || kind === "EVENT";

/** "guests", "passengers", "customers". The demo says guests everywhere. */
export function useGroup() {
  const { group } = useBusinessWords();
  return LIVE ? group : "guests";
}

/**
 * Closes a confirmed booking once it has started. The backend also waits for the no-show grace
 * period from the booking policies, and says so if it hasn't passed.
 */
export function MarkOutcome({ booking }: { booking: BookingDetail }) {
  const mark = useMarkBooking(booking.id);
  const [confirmingNoShow, setConfirmingNoShow] = useState(false);
  const { date, startTime, timezone } = booking.reservation;
  const { today } = useMe(), may = useCan()("BOOKINGS", "EDIT"), [now] = useState(() => nowIn(timezone, today));
  const order = isOrder(booking);

  if (!may || booking.status !== "CONFIRMED" || (!order && now < `${date} ${startTime}`)) return null;
  const name = firstName(booking.guestName);

  return (
    <div className="mt-6 grid gap-3">
      <p className="k-legend">{order ? `Does ${name} have their order?` : `Did ${name} turn up?`}</p>
      <div className="k-acts">
        <Btn small busy={mark.isPending && mark.variables === "COMPLETED"} disabled={mark.isPending} onClick={() => mark.mutate("COMPLETED")}>
          Yes, mark as done
        </Btn>
        <Btn small kind="soft" disabled={mark.isPending} onClick={() => setConfirmingNoShow(true)}>
          {order ? "No, never collected" : "No, a no-show"}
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
        This closes booking {booking.reference} and can’t be undone. {paysThem(booking) || wasFree(booking) ? "" : KEEPS}
      </Confirm>
    </div>
  );
}

/** A group that pays the business itself, so there's no money with BRDRS to give back or pay out. */
export const paysThem = (b: BookingDetail) => b.payment.collectedBy === "BUSINESS";
/** Most tables, and any free ticket: no money went through BRDRS, so none can go back. */
export const wasFree = ({ totalAmount, payment: { amount, refunded, collectedBy } }: BookingDetail) => LIVE && collectedBy !== "BUSINESS" && !totalAmount && !amount && !refunded;

/** What happens to the money after a no-show. */
export const KEEPS = LIVE ? "They don’t get anything back, so you’re paid as usual." : "What you keep depends on your no-show policy.";

/** What this person can do with it. */
export const useAllowed = ({ decision }: BookingDetail) => (useCan()("BOOKINGS", "EDIT") ? decision.allowedActions : []);

/** Who called it off, as a heading, and why. */
export const closedBy = ({ status, decision: { cancelledBy } }: BookingDetail, name: string, what = "request") =>
  cancelledBy === "TRAVELLER" ? `${name} cancelled` : cancelledBy === "BRDRS" ? "BRDRS cancelled this booking" : status === "DECLINED" ? `You declined this ${what}` : cancelledBy ? "You cancelled this booking" : "This booking was cancelled";
export const closedWhy = ({ decision: { cancelledBy, cancelReason, declineReason } }: BookingDetail) => {
  const why = cancelReason ?? declineReason;
  return !why ? "" : cancelledBy === "TRAVELLER" ? `They said “${why}”. ` : `${why}. `;
};

/** A group trip pays from its own wallet, so the money goes back there and not to whoever booked. */
const whoGets = (trip: string | null, name: string) => (LIVE && trip ? "The group" : name);

/** What became of the guest's money after a booking was called off. They pay BRDRS when they book. */
export const refundWords = (booking: BookingDetail, booker: string) => {
  const { groupTripId, payment: { status, collectedBy, refunded } } = booking, name = whoGets(groupTripId, booker);
  return wasFree(booking) ? "It was free to book, so there’s no money to give back." : collectedBy === "BUSINESS" ? "BRDRS hadn’t taken any money for it." : LIVE && status === "VOIDED" && !refunded ? "" : status === "REFUNDED" || (LIVE && status === "VOIDED") ? `${name} gets everything back.` : !LIVE ? `${name} wasn’t charged.` : status === "PARTIALLY_REFUNDED" ? `${name} gets part of it back, by the listing’s cancellation policy.` : `${name} doesn’t get anything back, by the listing’s cancellation policy.`;
};

/** What saying no or cancelling does to the money. The backend works it out, and refuses if it has changed since this was shown. */
export function MoneyBack({ booking, name: booker, error }: { booking: BookingDetail; name: string; error: unknown }) {
  const { ifCancelled: c } = booking.decision, name = whoGets(booking.groupTripId, booker), cash = (n: number) => formatMoney(n, booking.currency);
  if (paysThem(booking)) return <p className="text-[15px] leading-relaxed text-(--soft)">BRDRS hasn’t taken any money for this. If they’ve paid you anything, give it back to them yourself.</p>;
  if (wasFree(booking)) return <p className="text-[15px] leading-relaxed text-(--soft)">It was free to book, so there’s no money to give back.</p>;
  if (!c) return null;
  return (
    <>
      <Lines
        rows={[
          { label: `${name} gets back`, value: cash(c.guestGetsBack) },
          ...(c.serviceFee ? [{ label: "BRDRS’s service fee, included in that", value: cash(c.serviceFee) }] : []),
          ...(c.youLose ? [{ label: c.alreadyPaid ? "Comes off your next payout" : "You miss out on", value: cash(c.youLose) }] : []),
        ]}
      />
      {hasCode(error, "REFUND_CHANGED") && <Notice tone="warn" alert title={`What ${name.replace("The", "the")} gets back has changed`}>It’s {cash(c.guestGetsBack)} now. Nothing has been cancelled or sent. If that’s right, go ahead.</Notice>}
    </>
  );
}

const CANCEL_REASONS = [
  { id: "double", title: "We’re double booked", say: "We’ve taken two bookings for the same time and can’t host you." },
  { id: "closed", title: "We have to close", say: "We have to close on those dates." },
  { id: "broken", title: "Something is broken", say: "Something has broken and we can’t fix it before you arrive." },
  { id: "other", title: "Something else", say: "" },
] as const;

/**
 * Calls off a booking that was already confirmed. It's the vendor's choice, not the guest's, so the guest
 * gets everything back whatever the cancellation policy says.
 */
export function CancelBooking({ booking }: { booking: BookingDetail }) {
  const cancel = useCancelBooking(booking.id);
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<(typeof CANCEL_REASONS)[number]["id"] | null>(null);
  const [text, setText] = useState("");
  const name = firstName(booking.guestName);
  const taken = booking.payment.status !== "AUTHORIZED";
  const amount = formatMoney(booking.payment.amount, booking.payment.currency);
  const reason = CANCEL_REASONS.find((r) => r.id === why);
  const direct = paysThem(booking), free = wasFree(booking), refund = booking.decision.ifCancelled?.guestGetsBack;
  const back = !LIVE ? taken && amount : !!refund && formatMoney(refund, booking.currency);

  return (
    <>
      <Btn wide kind="ghost" onClick={() => setOpen(true)}>Cancel this booking</Btn>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Cancel ${name}’s booking`}
        actions={
          <>
            <Btn kind="danger" busy={cancel.isPending} disabled={!reason || !text.trim()} onClick={() => reason && cancel.mutate({ reason: reason.title, message: text.trim(), refund }, { onSuccess: () => setOpen(false) })}>
              {back ? `Cancel and refund ${back}` : "Cancel booking"}
            </Btn>
            <Btn kind="soft" onClick={() => setOpen(false)}>Keep booking</Btn>
          </>
        }
      >
        <div className="k-form">
          {!direct && (
            <Notice title={`Did ${name} ask to cancel?`}>
              Then ask them to cancel it in their own trips. {free ? "" : LIVE ? "The listing’s cancellation policy decides what they get back." : "Your cancellation policy decides what they get back."}
            </Notice>
          )}
          <PickOne
            label="Why are you cancelling?"
            value={why}
            onPick={(id) => {
              setWhy(id);
              const say = CANCEL_REASONS.find((r) => r.id === id)?.say;
              setText(say ? `I’m sorry, ${name}. ${say}${direct || free ? "" : " You’ll get everything back."}` : "");
            }}
            items={CANCEL_REASONS.map(({ id, title }) => ({ id, title }))}
          />
          {why && <TextArea label={`What ${name} will read`} value={text} onChange={(e) => setText(e.target.value)} error={text.trim() ? undefined : "Tell them why, in a sentence."} />}
          {LIVE ? <MoneyBack booking={booking} name={name} error={cancel.error} /> : (
            <Lines
              rows={[
                { label: `${name} gets back`, value: taken ? `${amount}, all of it` : `${amount}, which was only on hold` },
                { label: "You receive", value: formatMoney(0, booking.payment.currency) },
              ]}
            />
          )}
          <p className="text-[15px] text-(--soft)">You can’t undo this.{(!LIVE || booking.decision.allowedActions.includes("RESCHEDULE")) && ` If the dates are the problem, offer ${name} other ones first.`}</p>
          <Failed error={!hasCode(cancel.error, "REFUND_CHANGED") && cancel.error} fallback="We couldn’t cancel the booking. Try again." />
        </div>
      </Sheet>
    </>
  );
}

// Opens the tables, seats, area and staff note of a requested or confirmed booking.
// Hotel stays have rooms and trips have places, not tables.
export function AllocationEditor({ booking }: { booking: BookingDetail }) {
  const [editing, setEditing] = useState(false), { vendor } = useMe();
  const may = useCan()("BOOKINGS", "EDIT");
  if (!may || !isSeated(booking) || (!LIVE && vendor.type === "TOUR") || (booking.status !== "REQUESTED" && booking.status !== "CONFIRMED") || booking.stay) return null;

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

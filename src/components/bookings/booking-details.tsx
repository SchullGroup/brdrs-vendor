"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useBusinessWords } from "@/components/business-words";
import { Failed, Group, Loaded, Split } from "@/components/parts";
import { useNewChat } from "@/features/selling/messages/store";
import { Btn, Card, Confirm, Empty, Lines, Notice, Page, Status, Timeline } from "@/kit/kit";
import {
  useAcceptBooking,
  useBooking,
  useDeclineBooking,
  type BookingDetail,
  type PendingReschedule,
} from "@/lib/api/bookings";
import { ApiError } from "@/lib/api/client";
import { formatList, formatLongDate, formatMoney } from "@/lib/format";
import { AllocationEditor, MarkOutcome } from "./booking-actions";
import { at, bookingTone, firstName, guests, nights, paymentStatusLabel, paymentTone, rooms, zoneLabel } from "./status";

// /bookings/details?id=<booking UUID>
export function BookingDetailsPage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return <LoadBooking key={id} id={id}>{(booking) => <BookingDetails booking={booking} />}</LoadBooking>;
}

// Loads the booking and shows loading, not-found and error states; renders `children` once it's here.
export function LoadBooking({ id, children }: { id: string; children: (booking: BookingDetail) => React.ReactNode }) {
  const booking = useBooking(id);

  // A malformed id is a 400, an unknown one a 404.
  const notFound = id === "" || (booking.error instanceof ApiError && [400, 404].includes(booking.error.status));
  if (!booking.data && notFound) {
    return (
      <Page title="Booking not found">
        <Empty mood="lost" title="That link doesn’t match a booking" actions={<Btn to="/bookings">Go to bookings</Btn>}>
          Check the link, or search for the guest’s name in your bookings.
        </Empty>
      </Page>
    );
  }
  const loaded = <Loaded query={booking} what="this booking">{children}</Loaded>;
  return booking.isError && !booking.data ? <Page back={{ to: "/bookings", label: "Bookings" }} title="Booking">{loaded}</Page> : loaded;
}

// Who messages go to: the organiser for a group, else the guest.
export const contactName = (b: BookingDetail) => b.group?.organizer?.name ?? b.guestName;

/** The guest's name, the booking in one line, and ways to reach them. Shared with group bookings. */
export function BookingHead({ booking, children }: { booking: BookingDetail; children: React.ReactNode }) {
  const { reservation, stay } = booking;
  const chat = useNewChat(booking.reference);
  const contact = contactName(booking);
  const email = booking.group?.organizer?.email ?? booking.guest.email;
  return (
    <Page
      back={{ to: "/bookings", label: "Bookings" }}
      title={contact}
      intro={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Status tone={bookingTone[booking.status]}>{booking.statusLabel}</Status>
          {stay ? `${rooms(stay)}, ${formatLongDate(stay.checkInDate)} to ${formatLongDate(stay.checkOutDate)}` : `${guests(booking.partySize)}, ${formatLongDate(reservation.date)} at ${reservation.startTime}`}
        </span>
      }
      actions={
        <>
          {chat ? <Btn kind="soft" to={`/messages?with=${booking.reference}`}>Message {firstName(contact)}</Btn> : email && <Btn kind="soft" href={`mailto:${email}`}>Email {firstName(contact)}</Btn>}
          {booking.status !== "REQUESTED" && <Btn kind="ghost" to="/bookings/report">Report a problem</Btn>}
        </>
      }
    >
      {children}
    </Page>
  );
}

function BookingDetails({ booking }: { booking: BookingDetail }) {
  return (
    <BookingHead booking={booking}>
      <Split
        aside={
          <>
            <Decision booking={booking} />
            <Payment booking={booking} />
            <CustomerNotifications booking={booking} />
          </>
        }
      >
        <SpecialRequests booking={booking} />
        <Reservation booking={booking} />
        <BookingItems booking={booking} />
      </Split>
    </BookingHead>
  );
}

function Reservation({ booking }: { booking: BookingDetail }) {
  const { guest, reservation, stay } = booking;
  const assigned = reservation.tableLabels;
  // Tables are assigned on accepting; until then show what the availability check suggests.
  const check = booking.decision.availability;
  const suggested = check && "suggestedTables" in check ? check.suggestedTables : [];
  const tables = assigned.length > 0 ? assigned : suggested;
  const zone = zoneLabel(reservation.timezone);

  const contact = [
    { label: "Booking", value: booking.reference },
    { label: "Email", value: guest.email ?? "Not given" },
    { label: "Phone", value: guest.phone ?? "Not given" },
  ];
  const visit = stay
    ? [
        { label: <span className="whitespace-nowrap">Check-in</span>, value: `${formatLongDate(stay.checkInDate)}, from ${reservation.startTime} ${zone}` },
        { label: <span className="whitespace-nowrap">Check-out</span>, value: `${formatLongDate(stay.checkOutDate)}, by ${reservation.endTime} ${zone}` },
        { label: "Room", value: `${rooms(stay)}, ${nights(stay.nights)}` },
      ]
    : [
        { label: "Date", value: formatLongDate(reservation.date) },
        { label: "Time", value: `${reservation.startTime} to ${reservation.endTime} ${zone}` },
        ...(tables.length ? [{ label: tables.length > 1 ? "Tables" : "Table", value: `${formatList(tables)}${assigned.length === 0 ? " (suggested)" : ""}` }] : []),
        ...(reservation.reservedSeats ? [{ label: "Seats kept", value: reservation.reservedSeats }] : []),
        ...(reservation.assignedArea ? [{ label: "Area", value: reservation.assignedArea }] : []),
      ];

  return (
    <Group title="The booking" action={<AllocationEditor booking={booking} />}>
      <Lines rows={[...visit, { label: "Guests", value: guests(reservation.partySize) }, { label: "Branch", value: reservation.branch.name }, ...contact]} />
    </Group>
  );
}

function SpecialRequests({ booking }: { booking: BookingDetail }) {
  const words = useBusinessWords();
  const { dietary, accessibility, occasionAndNotes, kitchenNote } = booking.specialRequests;
  const requests = [
    ["Food", dietary],
    ["Access", accessibility],
    [words.staffNote, kitchenNote],
  ].filter(([, text]) => text);
  if (!requests.length && !occasionAndNotes) return null;

  return (
    <Card>
      {occasionAndNotes && (
        <blockquote>
          <p className="text-xl leading-relaxed font-medium text-pretty">“{occasionAndNotes}”</p>
          <footer className="mt-3 text-[15px] text-(--soft)">{firstName(contactName(booking))}’s note to you</footer>
        </blockquote>
      )}
      {requests.length > 0 && (
        <dl className={`grid gap-4 ${occasionAndNotes ? "mt-6" : ""}`}>
          {requests.map(([title, text]) => (
            <div key={title}>
              <dt className="text-[15px] text-(--soft)">{title}</dt>
              <dd className="mt-0.5 text-lg font-semibold">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

function BookingItems({ booking }: { booking: BookingDetail }) {
  const money = (amount: number) => formatMoney(amount, booking.currency);
  return (
    <Group title="What they booked">
      <Lines
        rows={booking.items.map((item) => ({ label: `${item.name}, ${item.quantity} ${item.unitLabel}${item.quantity > 1 ? ` at ${money(item.unitPrice)}` : ""}`, value: money(item.total) }))}
        total={{ label: "Total", value: money(booking.totalAmount) }}
      />
    </Group>
  );
}

function Decision({ booking }: { booking: BookingDetail }) {
  const accept = useAcceptBooking(booking.id);
  const decline = useDeclineBooking(booking.id);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const { availability, allowedActions, note } = booking.decision;
  const decided = accept.isSuccess || decline.isSuccess;
  const isRequest = booking.status === "REQUESTED";
  const busy = accept.isPending || decline.isPending;
  const name = firstName(booking.guestName);

  if (allowedActions.length === 0 && !decided) return null;
  if (decided) {
    return (
      <div role="status">
        <Notice tone={accept.isSuccess ? "good" : "info"} title={accept.isSuccess ? `${name} is booked in` : "Request declined"}>
          We’ve told them by email and in the app.
        </Notice>
      </div>
    );
  }

  return (
    // A confirmed booking can still be moved, but there's nothing left to decide.
    <Card title={isRequest ? `Can you take ${name}?` : "Change this booking"}>
      {availability && (
        <div className="mb-5">
          <Notice tone={availability.available ? "good" : "warn"} title={availability.headline}>{availability.message}</Notice>
        </div>
      )}
      {booking.pendingReschedule && <ProposalSummary booking={booking} proposal={booking.pendingReschedule} />}

      <div className="grid gap-2.5">
        {allowedActions.includes("ACCEPT") && <Btn wide busy={accept.isPending} disabled={busy} onClick={() => accept.mutate({})}>Accept request</Btn>}
        {allowedActions.includes("RESCHEDULE") && (
          <Btn wide kind="soft" to={`/bookings/reschedule?id=${booking.id}`}>
            {booking.pendingReschedule ? `Change the ${booking.stay ? "dates" : "time"} you offered` : `Offer ${booking.stay ? "other dates" : "another time"}`}
          </Btn>
        )}
        {allowedActions.includes("DECLINE") && <Btn wide kind="ghost" disabled={busy} onClick={() => setConfirmingDecline(true)}>Decline</Btn>}
      </div>
      <div className="mt-4 empty:hidden"><Failed error={accept.error ?? decline.error} fallback="We couldn’t save your decision. Try again." /></div>
      {isRequest && <p className="mt-5 text-[15px] leading-relaxed text-(--soft)">{note}</p>}
      <MarkOutcome booking={booking} />

      <Confirm
        open={confirmingDecline}
        onClose={() => setConfirmingDecline(false)}
        title={`Decline ${name}’s request?`}
        action="Decline request"
        danger
        busy={decline.isPending}
        onConfirm={() => decline.mutate({}, { onSettled: () => setConfirmingDecline(false) })}
      >
        We release the hold on their payment and tell them. If the date is the problem, offer another one instead.
      </Confirm>
    </Card>
  );
}

// The open reschedule proposal. The booking keeps its own time until the guest accepts.
export function ProposalSummary({ booking, proposal }: { booking: BookingDetail; proposal: PendingReschedule }) {
  const timeZone = booking.reservation.timezone;
  const name = firstName(contactName(booking));
  const checkIn = proposal.proposedDate.slice(0, 10);
  const checkOut = proposal.proposedCheckOutDate?.slice(0, 10);
  return (
    <div className="mb-5">
      <Notice
        title={
          checkOut
            ? `You offered ${formatLongDate(checkIn)} to ${formatLongDate(checkOut)}`
            : `You offered ${formatLongDate(checkIn)}, ${proposal.startTime} to ${proposal.endTime}`
        }
      >
        {proposal.tableLabels.length > 0 && `${formatList(proposal.tableLabels)}. `}
        {proposal.notifyGuest
          ? `Sent ${at(proposal.createdAt, timeZone)}. The booking stays as it is until ${name} accepts.`
          : `Saved ${at(proposal.createdAt, timeZone)}. ${name} hasn’t been told.`}
      </Notice>
    </div>
  );
}

function CustomerNotifications({ booking }: { booking: BookingDetail }) {
  const { requestReceivedAt, email, confirmation, reminder } = booking.customerNotifications;
  const proposal = booking.pendingReschedule;
  const timeZone = booking.reservation.timezone;
  const closed = booking.status === "DECLINED" || booking.status === "CANCELLED";
  const waiting = booking.status === "REQUESTED";

  return (
    <Group title="What we’ve told them">
      <Timeline
        items={[
          { title: "Request received", note: `${at(requestReceivedAt, timeZone)}${email ? `. ${email}` : ""}`, state: "done" },
          { title: "Confirmation", note: confirmation, state: waiting ? "now" : "done" },
          ...(proposal ? [{ title: booking.stay ? "New dates" : "New time", note: proposal.notifyGuest ? `Sent ${at(proposal.createdAt, timeZone)}` : "Not sent", state: "done" as const }] : []),
          ...(closed ? [] : [{ title: "Reminder", note: reminder, state: ["COMPLETED", "NO_SHOW"].includes(booking.status) ? ("done" as const) : undefined }]),
        ]}
      />
    </Group>
  );
}

export function Payment({ booking }: { booking: BookingDetail }) {
  const { status, amount, currency, note, reference } = booking.payment;
  return (
    <Group title="Payment" action={<Status tone={status ? paymentTone[status] : "plain"}>{status ? paymentStatusLabel[status] : "No payment"}</Status>}>
      <p className="font-display text-[32px] leading-none font-extrabold tracking-[-0.04em] tabular-nums">{formatMoney(amount, currency)}</p>
      {note && <p className="mt-3 text-[15px] leading-relaxed text-(--soft)">{note}</p>}
      {reference && <p className="mt-1 text-[15px] text-(--soft)">Payment {reference}</p>}
    </Group>
  );
}

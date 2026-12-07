"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useAcceptBooking,
  useBooking,
  useDeclineBooking,
  type BookingDetail,
  type PendingReschedule,
} from "@/lib/api/bookings";
import { ApiError, errorMessage } from "@/lib/api/client";
import { formatLongDate, formatMoney } from "@/lib/format";
import { AllocationEditor, MarkOutcome } from "./booking-actions";
import { at, firstName, guests, nights, paymentStatusLabel, rooms, statusTextClass, zoneLabel } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";

// /bookings/details?id=<booking UUID>
export function BookingDetailsPage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return <LoadBooking key={id} id={id}>{(booking) => <BookingDetails booking={booking} />}</LoadBooking>;
}

// Loads the booking and shows loading, not-found and error states; renders `children` once it's here.
export function LoadBooking({ id, children }: { id: string; children: (booking: BookingDetail) => React.ReactNode }) {
  const booking = useBooking(id);

  if (booking.data) return children(booking.data);

  // A malformed id is a 400, an unknown one a 404.
  const notFound = id === "" || (booking.error instanceof ApiError && [400, 404].includes(booking.error.status));
  if (notFound) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Booking not found</h1>
        <p className="mt-3 text-[15px] text-muted">Check the link, or find the booking in your bookings.</p>
        <Link href="/bookings" className={`mt-6 inline-block ${buttonClass}`}>
          Back to bookings
        </Link>
      </>
    );
  }

  if (booking.isError) {
    return (
      <div role="alert" className={card}>
        <p className="text-[15px]">{errorMessage(booking.error, "We couldn't load this booking.")}</p>
        <button type="button" onClick={() => booking.refetch()} className={`mt-4 ${buttonClass}`}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <p role="status" className="text-[15px] text-muted">
      Loading the booking…
    </p>
  );
}

// Who messages go to: the organizer for a group, else the guest.
export const contactName = (b: BookingDetail) => b.group?.organizer?.name ?? b.guestName;

function BookingDetails({ booking }: { booking: BookingDetail }) {
  return (
    <>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Booking Details</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.reference} · {booking.guestName}
          </p>
        </div>
        <p className={`text-[15px] font-medium sm:mt-2 ${statusTextClass[booking.status]}`}>{booking.statusLabel}</p>
      </div>

      {/* Two columns from xl: below that the reservation details need the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_350px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Reservation booking={booking} />
          <SpecialRequests booking={booking} />
          <BookingItems booking={booking} />
        </div>
        <div className="flex flex-col gap-5">
          <Decision booking={booking} />
          <CustomerNotifications booking={booking} />
          <Payment booking={booking} />
        </div>
      </div>
    </>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p>
      {label}: {children}
    </p>
  );
}

function Reservation({ booking }: { booking: BookingDetail }) {
  const { guest, reservation, stay } = booking;
  const assigned = reservation.tableLabels;
  // Tables are assigned on accepting; until then show what the availability check suggests.
  const check = booking.decision.availability;
  const suggested = check && "suggestedTables" in check ? check.suggestedTables : [];
  const tables = assigned.length > 0 ? assigned : suggested;

  const guestLines = (
    <div className="flex min-w-0 flex-col gap-4 wrap-break-word">
      <Line label="Guest">{guest.name}</Line>
      <Line label="Email">{guest.email ?? "Not given"}</Line>
      <Line label="Phone">{guest.phone ?? "Not given"}</Line>
    </div>
  );

  // A hotel stay: dates and rooms, no tables.
  if (stay) {
    const zone = zoneLabel(reservation.timezone);
    return (
      <section className={card}>
        <h2 className="text-lg font-semibold">Guest &amp; stay</h2>
        <div className="mt-5 grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
          {guestLines}
          <div className="flex flex-col gap-4">
            <Line label="Check-in">
              {formatLongDate(stay.checkInDate)} · from {reservation.startTime} {zone}
            </Line>
            <Line label="Check-out">
              {formatLongDate(stay.checkOutDate)} · by {reservation.endTime} {zone}
            </Line>
            <Line label="Length of stay">{nights(stay.nights)}</Line>
          </div>
          <div className="flex flex-col gap-4 border-t border-line pt-5 sm:col-span-2">
            <Line label="Rooms">{rooms(stay)}</Line>
            <Line label="Guests">{guests(reservation.partySize)}</Line>
            <Line label="Branch">{reservation.branch.name}</Line>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Guest &amp; reservation</h2>
      <div className="mt-5 grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
        {guestLines}
        <div className="flex flex-col gap-4">
          <Line label="Date">{reservation.dateLabel}</Line>
          <Line label="Time">
            {reservation.startTime}–{reservation.endTime} · {zoneLabel(reservation.timezone)}
          </Line>
          <Line label="Party size">{guests(reservation.partySize)}</Line>
        </div>
        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:col-span-2">
          <Line label="Branch">{reservation.branch.name}</Line>
          <Line label={tables.length > 1 ? "Assigned tables" : "Assigned table"}>
            {tables.length === 0
              ? "Not assigned yet"
              : `${tables.join(" + ")}${assigned.length === 0 ? " · suggested" : ""}${
                  reservation.reservedSeats ? ` · Seats ${reservation.reservedSeats}` : ""
                }`}
          </Line>
          {reservation.assignedArea && <Line label="Assigned area">{reservation.assignedArea}</Line>}
        </div>
      </div>
      <AllocationEditor booking={booking} />
    </section>
  );
}

function SpecialRequests({ booking }: { booking: BookingDetail }) {
  const { dietary, accessibility, occasionAndNotes, kitchenNote } = booking.specialRequests;
  const requests = [
    ["Dietary", dietary],
    ["Accessibility", accessibility],
    ["Occasion & notes", occasionAndNotes],
    ["Kitchen note", kitchenNote],
  ].filter(([, text]) => text);

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Special requests</h2>
      {requests.length === 0 ? (
        <p className="mt-5 text-[15px] text-muted">No special requests.</p>
      ) : (
        <dl className="mt-5 flex flex-col gap-5 text-[15px]">
          {requests.map(([title, text]) => (
            <div key={title}>
              <dt className="text-sm font-semibold">{title}</dt>
              <dd className="mt-2.5">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

function BookingItems({ booking }: { booking: BookingDetail }) {
  const money = (amount: number) => formatMoney(amount, booking.currency);
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Booking items</h2>

      {/* Below md each row renders as a stacked card; from md it's a normal table. */}
      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className={headCell}>Item</th>
              <th className={headCell}>Quantity</th>
              <th className={headCell}>Unit price</th>
              <th className={headCell}>Total</th>
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {booking.items.map((item) => (
              <tr
                key={item.id}
                className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
              >
                <td className={`font-medium md:font-normal ${cell}`}>{item.name}</td>
                <td className={`col-span-2 ${cell}`}>
                  {item.quantity} {item.unitLabel}
                  {/* No column header on the card, so show the unit price beside the quantity. */}
                  <span className="whitespace-nowrap text-muted md:hidden"> × {money(item.unitPrice)}</span>
                </td>
                <td className={`hidden md:table-cell ${cell}`}>{money(item.unitPrice)}</td>
                <td className={`col-start-2 row-start-1 text-right md:text-left ${cell}`}>{money(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-[15px]">Total booking value: {money(booking.totalAmount)}</p>
    </section>
  );
}

function Decision({ booking }: { booking: BookingDetail }) {
  const accept = useAcceptBooking(booking.id);
  const decline = useDeclineBooking(booking.id);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const { availability, allowedActions, note } = booking.decision;
  const decided = accept.isSuccess || decline.isSuccess;
  const isRequest = booking.status === "REQUESTED";
  const error = accept.error ?? decline.error;
  const busy = accept.isPending || decline.isPending;

  if (allowedActions.length === 0 && !decided) return null;

  return (
    <section className={card}>
      {/* A confirmed booking can still be moved, but there's nothing left to decide. */}
      <h2 className="text-lg font-semibold">{isRequest || decided ? "Decision" : "Change booking"}</h2>

      {decided ? (
        <p role="status" className="mt-5 text-[15px]">
          {decline.isSuccess ? "Request declined." : "Request accepted."} {booking.guestName} has been told by email
          and in-app.
        </p>
      ) : (
        <>
          {availability && (
            <>
              <p className={`mt-5 text-sm font-medium ${availability.available ? "text-success" : "text-warning"}`}>
                {availability.headline}
              </p>
              <p className="mt-4 text-sm text-muted">{availability.message}</p>
            </>
          )}

          {booking.pendingReschedule && (
            <ProposalSummary booking={booking} proposal={booking.pendingReschedule} />
          )}

          {confirmingDecline ? (
            <div role="alertdialog" aria-labelledby="decline-title" className="mt-5 rounded-md border border-line p-4">
              <p id="decline-title" className="text-[15px] font-medium">
                Decline this request?
              </p>
              <p className="mt-1 text-sm text-muted">The hold on the guest&apos;s payment is released.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingDecline(false)} className={buttonClass}>
                  Keep request
                </button>
                <button type="button" disabled={busy} onClick={() => decline.mutate({})} className={dangerClass}>
                  {decline.isPending ? "Declining…" : "Decline"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-start gap-5">
              {allowedActions.includes("ACCEPT") && (
                <button type="button" disabled={busy} onClick={() => accept.mutate({})} className={primaryClass}>
                  {accept.isPending ? "Accepting…" : "Accept request"}
                </button>
              )}
              {allowedActions.includes("RESCHEDULE") && (
                <Link href={`/bookings/reschedule?id=${booking.id}`} className={buttonClass}>
                  {booking.pendingReschedule ? `Change proposed ${booking.stay ? "dates" : "time"}` : "Reschedule"}
                </Link>
              )}
              {allowedActions.includes("DECLINE") && (
                <button type="button" disabled={busy} onClick={() => setConfirmingDecline(true)} className={dangerClass}>
                  Decline request
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {errorMessage(error, "We couldn't save your decision. Try again.")}
            </p>
          )}

          {isRequest && <p className="mt-5 text-sm text-muted">{note}</p>}

          <MarkOutcome booking={booking} />
        </>
      )}
    </section>
  );
}

// The open reschedule proposal. The booking keeps its own time until the guest accepts.
export function ProposalSummary({ booking, proposal }: { booking: BookingDetail; proposal: PendingReschedule }) {
  const timeZone = booking.reservation.timezone;
  const name = firstName(contactName(booking));
  const checkIn = proposal.proposedDate.slice(0, 10);
  const checkOut = proposal.proposedCheckOutDate?.slice(0, 10);
  return (
    <div className="mt-5 rounded-md bg-brand-soft p-4 text-sm">
      <p className="font-medium">{checkOut ? "New dates proposed" : "New time proposed"}</p>
      <p className="mt-1.5">
        {checkOut ? (
          `${formatLongDate(checkIn)} to ${formatLongDate(checkOut)}`
        ) : (
          <>
            {formatLongDate(checkIn)} · {proposal.startTime}–{proposal.endTime}
            {proposal.tableLabels.length > 0 && ` · ${proposal.tableLabels.join(" + ")}`}
          </>
        )}
      </p>
      <p className="mt-1.5 text-muted">
        {proposal.notifyGuest
          ? `Sent ${at(proposal.createdAt, timeZone)}. Waiting for ${name} to accept.`
          : `Saved ${at(proposal.createdAt, timeZone)} without notifying ${name}.`}
      </p>
    </div>
  );
}

function CustomerNotifications({ booking }: { booking: BookingDetail }) {
  const { requestReceivedAt, email, confirmation, reminder } = booking.customerNotifications;
  const proposal = booking.pendingReschedule;
  const timeZone = booking.reservation.timezone;
  const closed = booking.status === "DECLINED" || booking.status === "CANCELLED";

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Customer notifications</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <div>
          <Line label="Request received">{at(requestReceivedAt, timeZone)}</Line>
          {email && (
            <p className={`mt-4 text-sm ${email === "Email delivered" ? "text-success" : "text-warning"}`}>{email}</p>
          )}
        </div>
        <Line label="Confirmation">{confirmation}</Line>
        {proposal && (
          <Line label="Reschedule proposal">
            {proposal.notifyGuest ? `Sent · ${at(proposal.createdAt, timeZone)}` : "Not sent"}
          </Line>
        )}
        {!closed && <Line label="Reminder">{reminder}</Line>}
      </div>
    </section>
  );
}

function Payment({ booking }: { booking: BookingDetail }) {
  const { status, amount, currency, note } = booking.payment;
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Payment</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <Line label="Status">{status ? paymentStatusLabel[status] : "No payment"}</Line>
        <Line label="Amount">{formatMoney(amount, currency)}</Line>
      </div>
      {note && <p className="mt-4 text-sm text-muted">{note}</p>}
    </section>
  );
}

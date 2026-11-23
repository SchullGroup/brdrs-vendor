"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { isPending } from "@/lib/bookings";
import { formatLongDate, formatMoney, formatShortDate, formatTime } from "@/lib/format";
import { bookingStatusLabel, paymentStatusLabel } from "@/lib/labels";
import { useVendorStore, type Booking } from "@/store/vendor-store";
import { guests, statusTextClass } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass = "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50";

const total = (b: Booking) => b.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
const at = (iso: string) => `${formatShortDate(iso)} · ${formatTime(iso)}`;

// /bookings/details?id=SK-1048
export function BookingDetailsPage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return <BookingDetails key={id} id={id} />;
}

function BookingDetails({ id }: { id: string }) {
  const booking = useVendorStore((s) => s.bookings.find((b) => b.id === id));

  if (!booking) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Booking not found</h1>
        <p className="mt-3 text-[15px] text-muted">Check the link, or find the booking in your bookings.</p>
        <Link href="/bookings" className={`mt-6 inline-block bg-white ${buttonClass}`}>
          Back to bookings
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Booking Details</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.id} · {booking.name}
          </p>
        </div>
        <p className={`text-[15px] font-medium sm:mt-2 ${statusTextClass[booking.status]}`}>
          {bookingStatusLabel[booking.status]}
        </p>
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

function Reservation({ booking }: { booking: Booking }) {
  const branch = useVendorStore((s) => s.branches.find((b) => b.id === booking.branchId));

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Guest &amp; reservation</h2>
      <div className="mt-5 grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4 wrap-break-word">
          <Line label="Guest">{booking.name}</Line>
          <Line label="Email">{booking.email}</Line>
          <Line label="Phone">{booking.phone}</Line>
        </div>
        <div className="flex flex-col gap-4">
          <Line label="Date">{formatLongDate(booking.startsAt)}</Line>
          <Line label="Time">
            {formatTime(booking.startsAt)}–{formatTime(booking.endsAt)} · WAT
          </Line>
          <Line label="Party size">{guests(booking.partySize)}</Line>
        </div>
        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:col-span-2">
          <Line label="Branch">{branch?.name}</Line>
          <Line label="Assigned table">
            {booking.table ? `${booking.table.name} · Seats ${booking.table.seats}` : "Not assigned yet"}
          </Line>
        </div>
      </div>
    </section>
  );
}

function SpecialRequests({ booking }: { booking: Booking }) {
  const requests = [
    ["Dietary", booking.requests.dietary],
    ["Accessibility", booking.requests.accessibility],
    ["Occasion & notes", booking.requests.occasion],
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

function BookingItems({ booking }: { booking: Booking }) {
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
                key={item.name}
                className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
              >
                <td className={`font-medium md:font-normal ${cell}`}>{item.name}</td>
                <td className={`col-span-2 ${cell}`}>
                  {item.unit === "guest" ? guests(item.quantity) : `${item.quantity} ${item.quantity === 1 ? "portion" : "portions"}`}
                  {/* No column header on the card, so show the unit price beside the quantity. */}
                  <span className="whitespace-nowrap text-muted md:hidden"> × {formatMoney(item.unitPrice)}</span>
                </td>
                <td className={`hidden md:table-cell ${cell}`}>{formatMoney(item.unitPrice)}</td>
                <td className={`col-start-2 row-start-1 text-right md:text-left ${cell}`}>{formatMoney(item.quantity * item.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-[15px]">Total booking value: {formatMoney(total(booking))}</p>
    </section>
  );
}

function Decision({ booking }: { booking: Booking }) {
  const acceptBooking = useVendorStore((s) => s.acceptBooking);
  const declineBooking = useVendorStore((s) => s.declineBooking);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  // Shown after deciding on this visit, in place of the actions.
  const [decided, setDecided] = useState(false);

  if (!isPending(booking) && !decided) return null;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Decision</h2>

      {decided ? (
        <p role="status" className="mt-5 text-[15px]">
          {booking.status === "declined" ? "Request declined." : "Request accepted."} {booking.name} has been told by
          email and in-app.
        </p>
      ) : (
        <>
          {/* MOCK: the assigned table stands in for a real availability check (Availability, 13). */}
          {booking.table ? (
            <>
              <p className="mt-5 text-sm font-medium text-success">{booking.table.name} available</p>
              <p className="mt-4 text-sm text-muted">
                {booking.table.seats} seats are available for the requested time.
              </p>
            </>
          ) : (
            <p className="mt-5 text-sm font-medium text-warning">No table assigned yet</p>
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
                <button
                  type="button"
                  onClick={() => {
                    declineBooking(booking.id);
                    setDecided(true);
                  }}
                  className={dangerClass}
                >
                  Decline
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-start gap-5">
              <button
                type="button"
                onClick={() => {
                  acceptBooking(booking.id);
                  setDecided(true);
                }}
                className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
              >
                Accept request
              </button>
              {/* Reschedule booking (screen 12) isn't built yet. */}
              <button type="button" disabled className={`${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}>
                Reschedule
              </button>
              <button type="button" onClick={() => setConfirmingDecline(true)} className={dangerClass}>
                Decline request
              </button>
            </div>
          )}

          <p className="mt-5 text-sm text-muted">Your decision is sent to the guest by email and in-app.</p>
        </>
      )}
    </section>
  );
}

function CustomerNotifications({ booking }: { booking: Booking }) {
  const reminderHours = useVendorStore((s) => s.guestMessages.reminderHoursBefore);
  const decidedAt = booking.decidedAt ? ` · ${at(booking.decidedAt)}` : "";
  const confirmation = isPending(booking)
    ? "Waiting for acceptance"
    : booking.status === "declined"
      ? `Declined${decidedAt}`
      : `Sent${decidedAt}`;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Customer notifications</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <div>
          <Line label="Request received">{at(booking.requestedAt)}</Line>
          {booking.requestEmailDelivered && <p className="mt-4 text-sm text-success">Email delivered</p>}
        </div>
        <Line label="Confirmation">{confirmation}</Line>
        {booking.status !== "declined" && <Line label="Reminder">{reminderHours} hours before arrival</Line>}
      </div>
    </section>
  );
}

const paymentNote: Partial<Record<Booking["payment"], string>> = {
  authorized: "Captured only when the request is accepted.",
  released: "The hold on the guest's payment was released.",
};

function Payment({ booking }: { booking: Booking }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Payment</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <Line label="Status">{paymentStatusLabel[booking.payment]}</Line>
        <Line label="Amount">{formatMoney(total(booking))}</Line>
      </div>
      {paymentNote[booking.payment] && <p className="mt-4 text-sm text-muted">{paymentNote[booking.payment]}</p>}
    </section>
  );
}

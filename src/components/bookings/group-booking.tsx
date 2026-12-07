"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { useAcceptBooking, useDeclineBooking, type BookingDetail } from "@/lib/api/bookings";
import { errorMessage } from "@/lib/api/client";
import { formatLongDate, formatMoney } from "@/lib/format";
import { AllocationEditor, MarkOutcome } from "./booking-actions";
import { contactName, LoadBooking, ProposalSummary } from "./booking-details";
import { bookingHref, guests, paymentStatusLabel, statusTextClass } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

// The backend takes any area name; these are the design's.
const diningAreas = ["Main dining room", "Outdoor terrace", "Private dining room"];

// Static example: BRDRS has no hotel vendor type yet.
const hotelGroupExample = { roomType: "Standard double", rooms: 6, guests: 12 };

// /bookings/group?id=<booking UUID>
export function GroupBookingPage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return (
    <LoadBooking key={id} id={id}>
      {(booking) =>
        booking.group ? (
          <GroupBookingView booking={booking} group={booking.group} />
        ) : (
          <>
            <h1 className="text-[30px] leading-none font-semibold">Not a group booking</h1>
            <p className="mt-3 text-[15px] text-muted">
              {booking.reference} is an individual booking, so it has no group details.
            </p>
            <Link href={bookingHref(booking)} className={`mt-6 inline-block ${buttonClass}`}>
              Open booking
            </Link>
          </>
        )
      }
    </LoadBooking>
  );
}

function GroupBookingView({ booking, group }: { booking: BookingDetail; group: NonNullable<BookingDetail["group"]> }) {
  const accept = useAcceptBooking(booking.id);
  const decline = useDeclineBooking(booking.id);
  const { allocation } = group;
  const { availability, allowedActions } = booking.decision;

  const [reservedSeats, setReservedSeats] = useState(() => String(allocation.reservedSeats));
  const [area, setArea] = useState(() => allocation.assignedArea ?? diningAreas[0]);
  const [kitchenNote, setKitchenNote] = useState(() => booking.specialRequests.kitchenNote ?? "");
  const [seatsError, setSeatsError] = useState("");
  const [confirmingDecline, setConfirmingDecline] = useState(false);

  const pending = allowedActions.includes("ACCEPT");
  const decided = accept.isSuccess || decline.isSuccess;
  const busy = accept.isPending || decline.isPending;
  const error = accept.error ?? decline.error;
  const organizer = contactName(booking);
  const areas = diningAreas.includes(area) ? diningAreas : [area, ...diningAreas];

  function handleAccept() {
    const seats = Number(reservedSeats);
    if (!/^\d+$/.test(reservedSeats) || seats < booking.partySize || seats > 5000) {
      setSeatsError(`Enter between ${booking.partySize} and 5,000 seats.`);
      document.getElementById("reserved-seats")?.focus();
      return;
    }
    accept.mutate({ reservedSeats: seats, assignedArea: area, kitchenNote: kitchenNote.trim() || undefined });
  }

  const { dietary, accessibility, occasionAndNotes } = booking.specialRequests;
  const requestLine = [dietary, accessibility].filter(Boolean).join(" · ");

  return (
    <>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Group Booking</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.reference} · {booking.guestName}
          </p>
        </div>
        <p className={`text-[15px] font-medium sm:mt-2 ${statusTextClass[booking.status]}`}>{booking.statusLabel}</p>
      </div>

      {/* Two columns from xl: below that the allocation table needs the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Linked Group Trip</h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px] wrap-break-word">
              <p>Trip: {group.tripName ?? "Not linked"}</p>
              <p>Organizer: {organizer}</p>
              <p>Contact: {group.organizer?.email ?? booking.guest.email ?? "Not given"}</p>
              <p>
                Booking:{" "}
                {booking.stay
                  ? `${formatLongDate(booking.stay.checkInDate)} to ${formatLongDate(booking.stay.checkOutDate)}`
                  : `${booking.reservation.dateLabel} · ${booking.reservation.startTime}`}
              </p>
              <p>Party size: {guests(booking.partySize)}</p>
            </div>
            {/* Group Trips are planned on the guest side of BRDRS; there's no vendor page for them yet. */}
            <button type="button" disabled className={`mt-5 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}>
              View Group Trip
            </button>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Table allocation</h2>
            {allocation.tables.length > 0 ? (
              // Below md each row renders as a stacked card; from md it's a normal table.
              <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
                <table className="w-full text-left text-[15px]">
                  <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
                    <tr>
                      <th className={headCell}>Allocation</th>
                      <th className={headCell}>Seats</th>
                      <th className={headCell}>Service</th>
                      <th className={headCell}>Status</th>
                    </tr>
                  </thead>
                  <tbody className="flex flex-col gap-3 md:table-row-group">
                    {allocation.tables.map((t) => (
                      <tr
                        key={t.label}
                        className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                      >
                        <td className={`font-medium md:font-normal ${cell}`}>{t.label}</td>
                        <td className={`row-start-2 ${cell}`}>
                          {/* No column headers on the card, so say what the numbers are. */}
                          {t.seats}
                          <span className="md:hidden"> seats · {t.service}</span>
                        </td>
                        <td className={`hidden md:table-cell ${cell}`}>{t.service}</td>
                        <td className={`text-right text-sm text-success md:text-left ${cell}`}>
                          {t.status === "ASSIGNED" ? "Allocated" : "Available"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
                {pending ? "No tables can be allocated." : "No tables allocated."}
              </p>
            )}

            {pending && availability && !availability.available ? (
              <p className="mt-5 text-sm font-medium text-warning">
                {availability.headline}. {availability.message}
              </p>
            ) : (
              allocation.note && <p className="mt-5 text-sm text-muted">{allocation.note}</p>
            )}
            {!pending && allocation.assignedArea && (
              <p className="mt-5 text-sm text-muted">Assigned area: {allocation.assignedArea}</p>
            )}
            {/* A request's seats and area are set on accepting, above. */}
            {!pending && !decided && <AllocationEditor booking={booking} />}

            {pending && !decided && (
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <Field id="reserved-seats" label="Reserved seats" error={seatsError}>
                  <input
                    {...control("reserved-seats", seatsError)}
                    inputMode="numeric"
                    className={inputClass}
                    value={reservedSeats}
                    onChange={(e) => {
                      setReservedSeats(e.target.value);
                      setSeatsError("");
                    }}
                  />
                </Field>
                <Field id="area" label="Assigned area">
                  <Select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
                    {areas.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            )}
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Special requests</h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px]">
              {requestLine && <p>{requestLine}</p>}
              {occasionAndNotes && <p>{occasionAndNotes}</p>}
              {!requestLine && !occasionAndNotes && <p className="text-muted">No special requests.</p>}
            </div>
            <div className="mt-5">
              {pending && !decided ? (
                <Field id="kitchen-note" label="Kitchen note">
                  <input
                    id="kitchen-note"
                    maxLength={1000}
                    className={inputClass}
                    placeholder="For example: prepare the vegetarian set menu for two."
                    value={kitchenNote}
                    onChange={(e) => setKitchenNote(e.target.value)}
                  />
                </Field>
              ) : (
                <>
                  <p className="text-sm font-medium">Kitchen note</p>
                  <p className={`mt-2 text-[15px] ${booking.specialRequests.kitchenNote ? "" : "text-muted"}`}>
                    {booking.specialRequests.kitchenNote || "None"}
                  </p>
                </>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Group order</h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px]">
              {group.order.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <p>Total: {formatMoney(booking.totalAmount, booking.currency)}</p>
              <p>Payment: {booking.payment.status ? paymentStatusLabel[booking.payment.status] : "No payment"}</p>
            </div>

            {decided ? (
              <p role="status" className="mt-5 text-[15px]">
                {decline.isSuccess ? "Group booking declined." : "Group booking accepted."} {organizer} has been told
                by email and in-app.
              </p>
            ) : (
              allowedActions.length > 0 && (
                <>
                  {booking.pendingReschedule && (
                    <ProposalSummary booking={booking} proposal={booking.pendingReschedule} />
                  )}

                  {confirmingDecline ? (
                    <div role="alertdialog" aria-labelledby="decline-title" className="mt-5 rounded-md border border-line p-4">
                      <p id="decline-title" className="text-[15px] font-medium">
                        Decline this group booking?
                      </p>
                      <p className="mt-1 text-sm text-muted">The hold on the organizer&apos;s payment is released.</p>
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
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleAccept}
                          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {accept.isPending ? "Accepting…" : "Accept group booking"}
                        </button>
                      )}
                      {allowedActions.includes("RESCHEDULE") && (
                        <Link href={`/bookings/reschedule?id=${booking.id}`} className={buttonClass}>
                          {booking.pendingReschedule ? "Change proposed time" : "Propose another time"}
                        </Link>
                      )}
                      {allowedActions.includes("DECLINE") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmingDecline(true)}
                          className={dangerClass}
                        >
                          Decline
                        </button>
                      )}
                    </div>
                  )}

                  {error && (
                    <p role="alert" className="mt-4 text-sm text-red-600">
                      {errorMessage(error, "We couldn't save your decision. Try again.")}
                    </p>
                  )}

                  {pending && (
                    <p className="mt-5 text-sm text-muted">The organizer receives the decision by email and in-app.</p>
                  )}

                  <MarkOutcome booking={booking} />
                </>
              )
            )}
          </section>

          <HotelGroupAlternative />
        </div>
      </div>
    </>
  );
}

function HotelGroupAlternative() {
  const { roomType, rooms, guests } = hotelGroupExample;
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Hotel group alternative</h2>
      <p className="mt-5 text-[15px]">
        For hotel vendors, a Group Trip reserves a room block rather than restaurant tables.
      </p>
      <div className="mt-5 overflow-hidden rounded-md border border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="bg-subtle text-[13px] text-muted">
            <tr>
              <th className={headCell}>Room block</th>
              <th className={headCell}>Rooms</th>
              <th className={headCell}>Guests</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line">
              <td className="px-4 py-[18px]">{roomType}</td>
              <td className="px-4 py-[18px]">{rooms}</td>
              <td className="px-4 py-[18px]">{guests}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-5 text-sm text-muted">
        Assign room types, arrival/departure dates and occupancy before accepting.
      </p>
    </section>
  );
}

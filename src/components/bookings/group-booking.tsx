"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { allocateTables, seatCount, seatsTaken, tableTaken } from "@/lib/availability";
import { isPending } from "@/lib/bookings";
import { formatLongDate, formatMoney, formatTime } from "@/lib/format";
import { bookingStatusLabel, paymentStatusLabel } from "@/lib/labels";
import {
  diningAreas,
  hotelGroupExample,
  useVendorStore,
  type Booking,
  type GroupDetails,
} from "@/store/vendor-store";
import { ProposalSummary, total } from "./booking-details";
import { guests, statusTextClass } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50";
const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

const andList = new Intl.ListFormat("en", { type: "conjunction" });

// /bookings/group?id=SK-1051
export function GroupBookingPage() {
  const id = useSearchParams().get("id") ?? "";
  // The page stays mounted while ?id= changes, so a new id needs fresh state.
  return <GroupBooking key={id} id={id} />;
}

function GroupBooking({ id }: { id: string }) {
  const booking = useVendorStore((s) => s.bookings.find((b) => b.id === id));

  if (!booking?.group) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Group booking not found</h1>
        <p className="mt-3 text-[15px] text-muted">Check the link, or find the booking in your bookings.</p>
        <Link href="/bookings" className={`mt-6 inline-block ${buttonClass}`}>
          Back to bookings
        </Link>
      </>
    );
  }

  return <GroupBookingView booking={booking} group={booking.group} />;
}

function GroupBookingView({ booking, group }: { booking: Booking; group: GroupDetails }) {
  const branch = useVendorStore((s) => s.branches.find((b) => b.id === booking.branchId));
  const availability = useVendorStore((s) => s.availability[booking.branchId]);
  const allBookings = useVendorStore((s) => s.bookings);
  const acceptBooking = useVendorStore((s) => s.acceptBooking);
  const declineBooking = useVendorStore((s) => s.declineBooking);

  const [reservedSeats, setReservedSeats] = useState(() =>
    String(booking.tables.length > 0 ? seatCount(booking.tables) : booking.partySize),
  );
  const [area, setArea] = useState(() => group.area ?? diningAreas[0]);
  const [kitchenNote, setKitchenNote] = useState(group.kitchenNote);
  const [seatsError, setSeatsError] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  // Shown after deciding on this visit, in place of the actions.
  const [decided, setDecided] = useState(false);

  if (!branch || !availability) return null;

  const pending = isPending(booking);
  const capacity = branch.capacityPerSlot;
  const branchBookings = allBookings.filter((b) => b.branchId === booking.branchId);
  const service = `${formatTime(booking.startsAt)}–${formatTime(booking.endsAt)}`;

  // While pending, suggest free tables for the reserved seats; once decided, show what was allocated.
  const validSeats = /^\d+$/.test(reservedSeats) && Number(reservedSeats) >= booking.partySize;
  const seats = validSeats ? Number(reservedSeats) : booking.partySize;
  const free = availability.tables.filter((t) => !tableTaken(t, booking.startsAt, booking.endsAt, branchBookings, booking.id));
  const allocation = pending ? allocateTables(free, seats) : booking.tables;
  const seatsFree = capacity - seatsTaken(booking.startsAt, booking.endsAt, branchBookings, booking.id);
  const shortage = !allocation
    ? `Not enough free tables for ${seats} seats at this time.`
    : seatsFree < seats
      ? `Only ${Math.max(0, seatsFree)} of ${capacity} seats are free at this time.`
      : "";

  function accept() {
    if (!validSeats) {
      setSeatsError(`Enter at least ${booking.partySize} seats.`);
      document.getElementById("reserved-seats")?.focus();
      return;
    }
    if (shortage || !allocation) return setProblem(shortage);
    acceptBooking(booking.id, { tables: allocation, group: { ...group, area, kitchenNote: kitchenNote.trim() } });
    setDecided(true);
  }

  const requestLine = [booking.requests.dietary, booking.requests.accessibility].filter(Boolean).join(" · ");

  return (
    <>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Group Booking</h1>
          <p className="mt-3 text-[15px] text-muted">
            {booking.id} · {booking.name}
          </p>
        </div>
        <p className={`text-[15px] font-medium sm:mt-2 ${statusTextClass[booking.status]}`}>
          {bookingStatusLabel[booking.status]}
        </p>
      </div>

      {/* Two columns from xl: below that the allocation table needs the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Linked Group Trip</h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px] wrap-break-word">
              <p>
                Trip: {group.tripId} · {group.tripName}
              </p>
              <p>Organizer: {group.organizer}</p>
              <p>Contact: {booking.email}</p>
              <p>
                Booking: {formatLongDate(booking.startsAt)} · {formatTime(booking.startsAt)}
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
            {allocation && allocation.length > 0 ? (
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
                    {allocation.map((t) => (
                      <tr
                        key={t.name}
                        className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                      >
                        <td className={`font-medium md:font-normal ${cell}`}>{t.name}</td>
                        <td className={`row-start-2 ${cell}`}>
                          {/* No column headers on the card, so say what the numbers are. */}
                          {t.seats}
                          <span className="md:hidden"> seats · {service}</span>
                        </td>
                        <td className={`hidden md:table-cell ${cell}`}>{service}</td>
                        <td className={`text-right text-sm text-success md:text-left ${cell}`}>
                          {pending ? "Available" : "Allocated"}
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

            {pending ? (
              <p className={`mt-5 text-sm ${shortage ? "font-medium text-warning" : "text-muted"}`}>
                {shortage ||
                  `${allocation && allocation.length > 1 ? `${andList.format(allocation.map((t) => t.name))} can be joined. ` : ""}${seats} of ${capacity} seats will be allocated.`}
              </p>
            ) : (
              group.area && <p className="mt-5 text-sm text-muted">Assigned area: {group.area}</p>
            )}

            {pending && (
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
                      setProblem("");
                    }}
                  />
                </Field>
                <Field id="area" label="Assigned area">
                  <Select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
                    {diningAreas.map((a) => (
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
              {requestLine && <p>{requestLine}.</p>}
              {booking.requests.occasion && <p>{booking.requests.occasion}</p>}
              {!requestLine && !booking.requests.occasion && <p className="text-muted">No special requests.</p>}
            </div>
            <div className="mt-5">
              {pending ? (
                <Field id="kitchen-note" label="Kitchen note">
                  <input
                    id="kitchen-note"
                    className={inputClass}
                    placeholder="For example: prepare the vegetarian set menu for two."
                    value={kitchenNote}
                    onChange={(e) => setKitchenNote(e.target.value)}
                  />
                </Field>
              ) : (
                <>
                  <p className="text-sm font-medium">Kitchen note</p>
                  <p className={`mt-2 text-[15px] ${group.kitchenNote ? "" : "text-muted"}`}>
                    {group.kitchenNote || "None"}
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
              {booking.items.map((item) => (
                <p key={item.name}>
                  {item.name}: {item.quantity} × {formatMoney(item.unitPrice)}
                </p>
              ))}
              <p>Total: {formatMoney(total(booking))}</p>
              <p>Payment: {paymentStatusLabel[booking.payment]}</p>
            </div>

            {decided ? (
              <p role="status" className="mt-5 text-[15px]">
                {booking.status === "declined" ? "Group booking declined." : "Group booking accepted."} {group.organizer}{" "}
                has been told by email and in-app.
              </p>
            ) : (
              pending && (
                <>
                  {booking.proposal && <ProposalSummary booking={booking} proposal={booking.proposal} />}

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
                        onClick={accept}
                        className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
                      >
                        Accept group booking
                      </button>
                      {problem && (
                        <p role="alert" className="-mt-2 text-sm text-red-600">
                          {problem}
                        </p>
                      )}
                      <Link href={`/bookings/reschedule?id=${booking.id}`} className={buttonClass}>
                        {booking.proposal ? "Change proposed time" : "Propose another time"}
                      </Link>
                      <button type="button" onClick={() => setConfirmingDecline(true)} className={dangerClass}>
                        Decline
                      </button>
                    </div>
                  )}

                  <p className="mt-5 text-sm text-muted">The organizer receives the decision by email and in-app.</p>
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

// Static example: BRDRS has no hotel vendor type yet.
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

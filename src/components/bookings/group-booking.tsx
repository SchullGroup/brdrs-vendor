"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useBusinessWords } from "@/components/business-words";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Split } from "@/components/parts";
import { DeclineSheet } from "@/features/selling/bookings/Requests";
import { Btn, Card, Confirm, Empty, Lines, Notice, Page, Status, Table } from "@/kit/kit";
import { useAcceptBooking, type BookingDetail } from "@/lib/api/bookings";
import { useMe } from "@/lib/api/me";
import { formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { AllocationEditor, CancelBooking, closedBy, closedWhy, isSeated, MarkOutcome, refundWords, useAllowed } from "./booking-actions";
import { Asked, BookingHead, contactName, LoadBooking, Payment, ProposalSummary } from "./booking-details";
import { bookingHref, firstName, guests } from "./status";

// The backend takes any area name; restaurants pick from the design's, everyone else types their own.
const diningAreas = ["Main dining room", "Outdoor terrace", "Private dining room"];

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
          <Page back={{ to: "/bookings", label: "Bookings" }} title={booking.guestName}>
            <Empty title="This isn’t a group booking" actions={<Btn to={bookingHref(booking)}>Open the booking</Btn>}>
              {booking.reference} was made by one guest, so there are no group details to show.
            </Empty>
          </Page>
        )
      }
    </LoadBooking>
  );
}

function GroupBookingView({ booking, group }: { booking: BookingDetail; group: NonNullable<BookingDetail["group"]> }) {
  const words = useBusinessWords();
  const { vendor } = useMe(), restaurant = (booking.kind ?? vendor.type) === "RESTAURANT", seated = isSeated(booking);
  const accept = useAcceptBooking(booking.id);
  const { allocation } = group;
  const { availability } = booking.decision, allowedActions = useAllowed(booking);

  const [reservedSeats, setReservedSeats] = useState(() => String(allocation.reservedSeats));
  const [area, setArea] = useState(() => allocation.assignedArea ?? (restaurant ? diningAreas[0] : ""));
  const [kitchenNote, setKitchenNote] = useState(() => booking.specialRequests.kitchenNote ?? "");
  const [seatsError, setSeatsError] = useState("");
  const [declining, setDeclining] = useState(false);
  const [sure, setSure] = useState(false);

  const pending = allowedActions.includes("ACCEPT");
  const decided = ["DECLINED", "CANCELLED"].includes(booking.status);
  const full = pending && !!availability && !availability.available;
  const organiser = firstName(contactName(booking));
  const areas = !area || diningAreas.includes(area) ? diningAreas : [area, ...diningAreas];

  function handleAccept() {
    if (!seated) return accept.mutate({});
    const seats = Number(reservedSeats);
    if (!/^\d+$/.test(reservedSeats) || seats < booking.partySize || seats > 5000) {
      setSeatsError(`Enter between ${booking.partySize} and 5,000 seats.`);
      document.getElementById("reserved-seats")?.focus();
      return;
    }
    accept.mutate({ reservedSeats: seats, assignedArea: area.trim() || undefined, kitchenNote: kitchenNote.trim() || undefined });
  }

  const { dietary, accessibility, occasionAndNotes } = booking.specialRequests;
  const needs = [dietary, accessibility].filter(Boolean).join(". ");

  const answer = decided ? (
    <div role="status">
      <Notice title={closedBy(booking, organiser, "group")}>
        {LIVE && closedWhy(booking)}{booking.decision.cancelledBy !== "TRAVELLER" && `We’ve told ${organiser} by email and in the app. `}{LIVE ? refundWords(booking, organiser) : booking.payment.status === "REFUNDED" ? "They get everything back." : "They weren’t charged."}
      </Notice>
    </div>
  ) : allowedActions.length === 0 ? LIVE && <><Asked booking={booking} /><MarkOutcome booking={booking} /></> : (
      <Card title={pending ? `Can you take ${guests(booking.partySize)}?` : "Change this booking"}>
        {pending && availability && (
          <div className="mb-5">
            <Notice tone={availability.available ? "good" : "warn"} title={availability.headline}>{availability.message}</Notice>
          </div>
        )}
        {booking.pendingReschedule && <ProposalSummary booking={booking} proposal={booking.pendingReschedule} />}
        <Asked booking={booking} />
        <div className="grid gap-2.5">
          {pending && !full && <Btn wide busy={accept.isPending} onClick={handleAccept}>Accept group</Btn>}
          {allowedActions.includes("RESCHEDULE") && (
            <Btn wide kind={full ? "fill" : "soft"} to={`/bookings/reschedule?id=${booking.id}`}>
              {booking.pendingReschedule ? "Change what you offered" : `Offer ${booking.stay ? "other dates" : "another time"}`}
            </Btn>
          )}
          {full && <Btn wide kind="soft" onClick={() => setSure(true)}>Accept anyway</Btn>}
          {allowedActions.includes("DECLINE") && <Btn wide kind="ghost" onClick={() => setDeclining(true)}>Decline</Btn>}
          {allowedActions.includes("CANCEL") && <CancelBooking booking={booking} />}
        </div>
        <div className="mt-4 empty:hidden"><Failed error={accept.error} fallback="We couldn’t save your decision. Try again." /></div>
        {pending && <p className="mt-5 text-[15px] leading-relaxed text-(--soft)">We tell {organiser} by email and in the app, and they tell the group.</p>}
        <MarkOutcome booking={booking} />
      </Card>
  );

  return (
    <BookingHead booking={booking}>
      <Split
        aside={
          <>
            {answer}
            <Payment booking={booking} />
          </>
        }
      >
        {(occasionAndNotes || needs) && (
          <Card>
            {occasionAndNotes && (
              <blockquote>
                <p className="text-xl leading-relaxed font-medium text-pretty">“{occasionAndNotes}”</p>
                <footer className="mt-3 text-[15px] text-(--soft)">{organiser}’s note to you</footer>
              </blockquote>
            )}
            {needs && <p className={`text-lg font-semibold ${occasionAndNotes ? "mt-5" : ""}`}>{needs}</p>}
          </Card>
        )}

        <Group title="The group">
          <Lines
            rows={[
              { label: "Trip", value: group.tripName ?? "Not linked to a group trip" },
              { label: "Organiser", value: contactName(booking) },
              { label: "Email", value: group.organizer?.email ?? booking.guest.email ?? "Not given" },
              { label: "When", value: booking.stay ? `${formatLongDate(booking.stay.checkInDate)} to ${formatLongDate(booking.stay.checkOutDate)}` : `${formatLongDate(booking.reservation.date)} at ${booking.reservation.startTime}` },
              { label: "People", value: guests(booking.partySize) },
              { label: "Booking", value: booking.reference },
            ]}
          />
        </Group>

        {seated && <Group title={allocation.tables.length > 0 ? "Tables" : `Where they’ll be`} action={!pending && !decided && <AllocationEditor booking={booking} />}>
          <div className="grid gap-5">
            {allocation.tables.length > 0 && (
              <div className="k-card flush">
                <Table
                  label="Tables for this group"
                  rows={allocation.tables}
                  keyOf={(t) => t.label}
                  columns={[
                    { head: "Table", cell: (t) => <b>{t.label}</b> },
                    { head: "Seats", cell: (t) => t.seats },
                    { head: "Service", cell: (t) => t.service },
                    { head: "Status", cell: (t) => <Status tone={t.status === "ASSIGNED" ? "good" : "plain"}>{t.status === "ASSIGNED" ? "Theirs" : "Free"}</Status> },
                  ]}
                />
              </div>
            )}
            {allocation.note && <p className="text-[15px] text-(--soft)">{allocation.note}</p>}
            {pending && !decided ? (
              <div className="k-form">
                <div className="k-two">
                  <Field id="reserved-seats" label="Seats to keep" error={seatsError}>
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
                  <Field id="area" label="Area">
                    {restaurant ? (
                      <Select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
                        {areas.map((a) => <option key={a}>{a}</option>)}
                      </Select>
                    ) : (
                      <input id="area" maxLength={100} className={inputClass} placeholder="By the rail, front row" value={area} onChange={(e) => setArea(e.target.value)} />
                    )}
                  </Field>
                </div>
                <Field id="kitchen-note" label={words.staffNote} hint="Guests don’t see this.">
                  <input id="kitchen-note" maxLength={1000} className={inputClass} value={kitchenNote} onChange={(e) => setKitchenNote(e.target.value)} />
                </Field>
              </div>
            ) : (
              <Lines
                rows={[
                  { label: "Seats kept", value: allocation.reservedSeats },
                  { label: "Area", value: allocation.assignedArea ?? "Not set" },
                  { label: words.staffNote, value: booking.specialRequests.kitchenNote || "None" },
                ]}
              />
            )}
          </div>
        </Group>}

        <Group title="What they booked">
          <Lines rows={booking.items.map((i) => ({ label: `${i.name}, ${i.quantity} at ${formatMoney(i.unitPrice, booking.currency)}`, value: formatMoney(i.total, booking.currency) }))} total={{ label: "Total", value: formatMoney(booking.totalAmount, booking.currency) }} />
        </Group>
      </Split>

      <DeclineSheet booking={booking} open={declining} onClose={() => setDeclining(false)} />
      <Confirm
        open={sure}
        onClose={() => setSure(false)}
        title={`Take ${guests(booking.partySize)} without the space?`}
        action="Accept anyway"
        busy={accept.isPending}
        onConfirm={() => {
          setSure(false);
          handleAccept();
        }}
      >
        {availability?.message} Only accept if you’ve made room some other way.
      </Confirm>
    </BookingHead>
  );
}

"use client";
import { useState } from "react";
import { at, bookingHref, bookingTone } from "@/components/bookings/status";
import { Failed, Loaded } from "@/components/parts";
import { Avatar, Btn, Confirm, Empty, Lines, Notice, Outcome, Page, PickOne, RowLink, Status, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { useAcceptBooking, useBooking, useBookingList, useBookings, useDeclineBooking, type BookingDetail, type BookingListItem } from "@/lib/api/bookings";
import { ApiError } from "@/lib/api/client";
import { useCan, useCurrentBranch, useMe } from "@/lib/api/me";
import { formatLongDate, formatMoney } from "@/lib/format";
import { firstName, plural, useParam, useShow } from "../lib";
import { Group, Photo, Ready, Sheet, Split } from "../ui";
import { lengthOf, wantOf, whenOf } from "./words";

const back = { to: "/bookings/requests", label: "Requests" };

/** Everyone waiting for a yes or no. */
export function RequestsPage() {
  const show = useShow(), branch = useCurrentBranch();
  const list = useBookingList({ branchId: branch?.id, status: "REQUESTED", page: 1, limit: 50 });
  return (
    <Ready what="booking requests" area="BOOKINGS">
      <Loaded query={list} what="booking requests">{(data) => <Queue asks={show === "empty" ? [] : data.bookings} />}</Loaded>
    </Ready>
  );
}
function Queue({ asks }: { asks: BookingListItem[] }) {
  // The list has names and dates. The guest's own words and the amount come with each booking.
  const details = useBookings(asks.map((b) => b.id)), zone = useMe().vendor.timezone;
  const open = asks.filter((b) => !b.offeredAnotherTime), offered = asks.filter((b) => b.offeredAnotherTime);
  return (
    <Page title="Requests" intro={open.length ? `${plural(open.length, "guest is", "guests are")} waiting for an answer. Their money is on hold until you decide.` : undefined}>
      {open.length > 0 && <ul className="sell-asks">{open.map((b) => {
        const d = details.find((x) => x?.id === b.id);
        return (
          <li key={b.id}><KitLink to={bookingHref(b)}>
            {b.imageUrl ? <Photo src={b.imageUrl} /> : <span className="none"><Avatar name={b.guestName} /></span>}
            <div><h2>{firstName(b.guestName)} would like {d ? wantOf(d) : lengthOf(b)}</h2><p>{whenOf(b)}. {plural(b.partySize, "guest")}{b.type === "GROUP" ? ", as a group" : ""}.</p>{d?.specialRequests.occasionAndNotes && <blockquote>{d.specialRequests.occasionAndNotes}</blockquote>}</div>
            {d && <span className="end"><b>{formatMoney(d.totalAmount, d.currency)}</b><small>Asked {at(d.customerNotifications.requestReceivedAt, zone)}</small></span>}
          </KitLink></li>
        );
      })}</ul>}
      {!open.length && <Empty mood="happy" title="Nobody is waiting" actions={<Btn kind="soft" to="/bookings">See all bookings</Btn>}>New requests land here, and we email you too.</Empty>}
      {offered.length > 0 && <Group title="Waiting for the guest" note="You offered another time. It’s their turn to answer."><div className="k-card flush">{offered.map((b) => <RowLink key={b.id} to={bookingHref(b)} icon={<Avatar name={b.guestName} />} title={b.guestName} note={`Asked for ${whenOf(b)}`} end={<Status tone="warn">Waiting for the guest</Status>} />)}</div></Group>}
    </Page>
  );
}

export function RequestPage() {
  const byId = useParam("id"), byRef = useParam("ref"), id = byId ?? byRef ?? "", booking = useBooking(id);
  const gone = !id || (booking.error instanceof ApiError && [400, 404].includes(booking.error.status));
  return (
    <Ready what="this request" area="BOOKINGS">
      {!booking.data && gone ? <Page back={back} title="Request"><Empty mood="lost" title="We can’t find that request" actions={<Btn to="/bookings/requests">See all requests</Btn>}>It may have been withdrawn by the guest, or answered by someone on your team.</Empty></Page>
        : <Loaded query={booking} what="this request">{(b) => <Request key={b.id} b={b} />}</Loaded>}
    </Ready>
  );
}

const REASONS = [
  { id: "full", title: "We’re full then", say: "We’re fully booked on those dates." }, { id: "closed", title: "We’re closed then", say: "We’re closed at that time." }, { id: "big", title: "The group is too big", say: "We can’t fit a group that size." },
  { id: "need", title: "We can’t meet a special request", say: "We can’t do what you asked for safely, and we’d rather tell you now." }, { id: "price", title: "The price was wrong", say: "The price you saw was out of date." }, { id: "other", title: "Something else", say: "" },
] as const;
type Reason = (typeof REASONS)[number]["id"];

/** Says no, with a reason the guest will read. Also used for groups. */
export function DeclineSheet({ booking: b, open, onClose, onDone }: { booking: BookingDetail; open: boolean; onClose: () => void; onDone?: () => void }) {
  const decline = useDeclineBooking(b.id), name = firstName(b.guestName), [why, setWhy] = useState<Reason | null>(null), [text, setText] = useState("");
  const send = () => decline.mutate({ reason: REASONS.find((r) => r.id === why)?.title, message: text.trim() }, { onSuccess: () => { onClose(); onDone?.(); } });
  return (
    <Sheet open={open} onClose={onClose} title={`Decline ${name}’s request`} actions={<><Btn kind="danger" busy={decline.isPending} disabled={!why || !text.trim()} onClick={send}>Decline request</Btn><Btn kind="soft" to={`/bookings/reschedule?id=${b.id}`}>{b.stay ? "Offer other dates" : "Offer another time"}</Btn></>}>
      <div className="k-form">
        <PickOne label="Reason" value={why} onPick={(id) => { setWhy(id); setText(REASONS.find((x) => x.id === id)?.say ?? ""); }} items={REASONS.map((x) => ({ id: x.id, title: x.title }))} />
        {why && <TextArea label={`What ${name} will read`} value={text} onChange={(e) => setText(e.target.value)} error={!text.trim() ? "Tell them why, in a sentence." : undefined} />}
        <Failed error={decline.error} fallback="We couldn’t decline the request. Try again." />
      </div>
    </Sheet>
  );
}

function Request({ b }: { b: BookingDetail }) {
  const show = useShow(), can = useCan(), accept = useAcceptBooking(b.id), zone = useMe().vendor.timezone;
  const [declining, setDeclining] = useState(show === "decline"), [sure, setSure] = useState(false);
  const name = firstName(b.guestName), what = wantOf(b), money = (n: number) => formatMoney(n, b.currency), check = b.decision.availability, room = !check || check.available;
  const chat = `/messages?with=${b.reference}&booking=${b.id}`, details = bookingHref({ ...b, status: "CONFIRMED" });
  const state = show && ["accepted", "declined", "proposed", "withdrawn"].includes(show) ? show : b.status === "CONFIRMED" ? "accepted" : b.status === "DECLINED" ? "declined" : b.status === "CANCELLED" ? "withdrawn" : b.status !== "REQUESTED" ? "past" : b.pendingReschedule ? "proposed" : "waiting";

  if (state === "accepted") return <Outcome mood="happy" title={`${name} is coming`} actions={<><Btn to={details}>View booking</Btn><Btn kind="soft" to={chat}>Say hello</Btn><Btn kind="soft" to="/bookings/requests">Next request</Btn></>} below={<Lines rows={[{ label: "They booked", value: what.replace(/^(an?|the) /, "").replace(/^./, (c) => c.toUpperCase()) }, { label: "When", value: whenOf(b) }, { label: "Booking", value: b.reference }]} total={{ label: "Paid", value: money(b.totalAmount) }} />}>We’ve sent the confirmation and taken the payment. It’s in your bookings and your calendar.</Outcome>;
  if (state === "declined") return <Outcome mood="oops" title="Request declined" actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to="/bookings/availability">Check your availability</Btn></>}>We’ve told {name} and released the money we were holding. If you’re full or closed then, close those dates so nobody else asks for them.</Outcome>;
  if (state === "withdrawn") return <Outcome mood="lost" title={`${name} changed their mind`} actions={<Btn to="/bookings/requests">Back to requests</Btn>}>They withdrew this request before you answered. Nothing was charged and those dates are free again.</Outcome>;
  if (state === "proposed") {
    const p = b.pendingReschedule, offer = p && (p.proposedCheckOutDate ? `${formatLongDate(p.proposedDate)} to ${formatLongDate(p.proposedCheckOutDate)}` : `${formatLongDate(p.proposedDate)} at ${p.startTime}`);
    return <Outcome mood="waiting" title={`Waiting for ${name}`} actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to={`/bookings/reschedule?id=${b.id}`}>Change what you offered</Btn><Btn kind="soft" to={chat}>Send a message</Btn></>} below={<Lines rows={[{ label: "They asked for", value: whenOf(b) }, { label: "You offered", value: offer ?? "Sat 16 to Tue 19 Jan 2027" }, ...(p?.proposedTotal != null ? [{ label: "New price", value: money(p.proposedTotal) }] : [])]} />}>We’ve sent what you offered. If {name} says yes, it’s booked. If not, the money goes back to them.</Outcome>;
  }
  if (state === "past") return <Page back={back} title={b.guestName}><Empty title="This one has been and gone" actions={<Btn to={details}>View booking</Btn>}>{b.reference} isn’t waiting for an answer any more. <Status tone={bookingTone[b.status]}>{b.statusLabel}</Status></Empty></Page>;

  const yes = () => accept.mutate({}, { onSettled: () => setSure(false) });
  const needs = [["Food", b.specialRequests.dietary], ["Access", b.specialRequests.accessibility]].filter(([, text]) => text);
  return (
    <Page back={back} title={`${name} would like ${what}`} intro={`${whenOf(b)}, for ${plural(b.partySize, "person", "people")}.`} actions={<Status tone="warn">Asked {at(b.customerNotifications.requestReceivedAt, zone)}</Status>}>
      <Split aside={
        <>
          <Group title="Payment"><Lines rows={b.items.map((i) => ({ label: `${i.name}, ${i.quantity} ${i.unitLabel}`, value: money(i.total) }))} total={{ label: "On hold from the guest", value: money(b.totalAmount) }} /><p className="k-soft mt-3 text-sm">Your BRDRS fee shows in your earnings once you accept.</p></Group>
          <Group title={`About ${name}`}><Lines rows={[{ label: "Name", value: b.guestName }, { label: "Email", value: b.guest.email ?? "Not given" }, { label: "Phone", value: b.guest.phone ?? "Not given" }, { label: "Booking", value: b.reference }]} /><div className="k-acts mt-5"><Btn small kind="soft" to={chat}>Message {name}</Btn></div></Group>
        </>
      }>
        {b.specialRequests.occasionAndNotes && <blockquote className="sell-quote">{b.specialRequests.occasionAndNotes}</blockquote>}
        {needs.length > 0 && <Lines rows={needs.map(([label, value]) => ({ label, value }))} />}
        {check && <Notice tone={room ? "good" : "warn"} title={check.headline} actions={room ? undefined : <Btn small kind="white" to="/bookings/availability">Change what you have free</Btn>}>{check.message}</Notice>}
        {can("BOOKINGS", "EDIT") && <>
          <div className="k-acts">
            {room && <Btn busy={accept.isPending} onClick={yes}>Accept</Btn>}
            <Btn kind={room ? "soft" : "fill"} to={`/bookings/reschedule?id=${b.id}`}>{b.stay ? "Offer other dates" : "Offer another time"}</Btn>
            {!room && <Btn kind="soft" onClick={() => setSure(true)}>Accept anyway</Btn>}
            <Btn kind="ghost" onClick={() => setDeclining(true)}>Decline</Btn>
          </div>
          <Failed error={accept.error} fallback="We couldn’t accept the request. Try again." />
          <p className="k-soft leading-relaxed">Accepting takes the payment and confirms the booking straight away. Declining lets go of the money we’re holding.</p>
        </>}
      </Split>
      <DeclineSheet booking={b} open={declining} onClose={() => setDeclining(false)} />
      <Confirm open={sure} onClose={() => setSure(false)} title={`Take ${name} without the space?`} action="Accept anyway" busy={accept.isPending} onConfirm={yes}>{check?.message} Only accept if you’ve made room some other way.</Confirm>
    </Page>
  );
}

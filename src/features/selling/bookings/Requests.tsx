"use client";
import { useState, type ReactNode } from "react";
import { closedBy, closedWhy, MoneyBack, paysThem, refundWords, useAllowed, wasFree } from "@/components/bookings/booking-actions";
import { at, bookingHref, bookingTone } from "@/components/bookings/status";
import { Failed, Loaded } from "@/components/parts";
import { Avatar, Btn, Confirm, Empty, Lines, Notice, Outcome, Page, PickOne, RowLink, Status, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { offeredTotal, useAcceptBooking, useBooking, useBookingList, useBookings, useDeclineBooking, useStayRescheduleOptions, type BookingDetail, type BookingListItem } from "@/lib/api/bookings";
import { ApiError, hasCode } from "@/lib/api/client";
import { useCan, useCurrentBranch, useMe } from "@/lib/api/me";
import { useAnswerChange, useAnswerTable, useAskedChanges, useTableRequests, type AskedChange, type TableRequest } from "@/lib/api/requests";
import { formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { dates, firstName, longDay, nightsBetween, plural, useParam, useShow } from "../lib";
import { Group, MoneyField, Photo, Ready, Sheet, Split } from "../ui";
import { changeOf, lengthOf, wantOf, whenOf } from "./words";

const back = { to: "/bookings/requests", label: "Requests" };

/** Everyone waiting for a yes or no. */
export function RequestsPage() {
  const show = useShow(), branch = useCurrentBranch();
  const list = useBookingList({ branchId: branch?.id, status: "REQUESTED", page: 1, limit: 50 });
  const tables = useTableRequests("WAITING"), kept = useTableRequests("YES"), changes = useAskedChanges();
  return (
    <Ready what="booking requests" area="BOOKINGS" query={[list, tables, kept, changes]}>
      <Loaded query={list} what="booking requests">{(data) => <Queue asks={show === "empty" ? [] : data.bookings} changes={changes.data?.changes ?? []} tables={tables.data?.items ?? []} kept={kept.data?.items ?? []} />}</Loaded>
    </Ready>
  );
}
const tableWhen = (r: TableRequest) => `${longDay(r.date)}${r.time ? ` at ${r.time}` : ""}`;
/** One person waiting for an answer. */
const Ask = ({ to, name, title, note, said, asked }: { to: string; name: string; title: string; note: string; said: string | null; asked: string }) => (
  <li><KitLink to={to}><span className="none"><Avatar name={name} /></span><div><h2>{title}</h2><p>{note}</p>{said && <blockquote>{said}</blockquote>}</div><span className="end"><small>Asked {asked}</small></span></KitLink></li>
);
function Queue({ asks, changes, tables, kept }: { asks: BookingListItem[]; changes: AskedChange[]; tables: TableRequest[]; kept: TableRequest[] }) {
  // The list has names and dates. The guest's own words and the amount come with each booking.
  const details = useBookings(asks.map((b) => b.id)), zone = useMe().vendor.timezone;
  const moved = (b: BookingListItem) => b.offeredAnotherTime ?? !!details.find((x) => x?.id === b.id)?.pendingReschedule;
  const open = asks.filter((b) => !moved(b)), offered = asks.filter(moved), waiting = open.length + changes.length + tables.length;
  return (
    <Page title="Requests" intro={waiting ? `${plural(waiting, "guest is", "guests are")} waiting for an answer.${!LIVE ? " Their money is on hold until you decide." : !open.length || details.every((d) => d && wasFree(d)) ? "" : details.some((d) => d && (paysThem(d) || wasFree(d))) ? " Anyone who has paid BRDRS gets it all back if you say no." : " Anyone asking to book has paid BRDRS already, and gets it all back if you say no."}` : undefined}>
      {open.length > 0 && <ul className="sell-asks">{open.map((b) => {
        const d = details.find((x) => x?.id === b.id);
        return (
          <li key={b.id}><KitLink to={bookingHref(b)}>
            {b.imageUrl ? <Photo src={b.imageUrl} /> : <span className="none"><Avatar name={b.guestName} /></span>}
            <div><h2>{firstName(b.guestName)} would like {d ? wantOf(d) : lengthOf(b)}</h2><p>{whenOf(b)}. {plural(b.partySize, "guest")}{b.type === "GROUP" ? ", as a group" : ""}.</p>{d?.specialRequests.occasionAndNotes && <blockquote>{d.specialRequests.occasionAndNotes}</blockquote>}</div>
            {d && <span className="end"><b>{wasFree(d) ? "Free" : formatMoney(d.totalAmount, d.currency)}</b><small>Asked {at(d.customerNotifications.requestReceivedAt, zone)}</small></span>}
          </KitLink></li>
        );
      })}</ul>}
      {changes.length > 0 && <Group title="Changes to a booking" note="The booking stays as it is until you answer."><ul className="sell-asks">{changes.map((c) => <Ask key={c.id} to={`/bookings/request?change=${c.id}`} name={c.booking.guestName} title={`${firstName(c.booking.guestName)} would like ${changeOf(c)}`} note={`${c.kind === "OTHER" ? "" : `${c.words} `}${c.booking.reference}, ${c.booking.option ?? c.booking.title}.`} said={c.note} asked={at(c.createdAt, zone)} />)}</ul></Group>}
      {tables.length > 0 && <Group title="Tables people ask for" note="There’s no payment with these. Say if you can fit them in."><ul className="sell-asks">{tables.map((r) => <Ask key={r.id} to={`/bookings/request?table=${r.id}`} name={r.from} title={`${firstName(r.from)} would like a table for ${r.guests}`} note={`${tableWhen(r)}${r.branch ? `, ${r.branch.name}` : ""}.`} said={r.note} asked={at(r.createdAt, zone)} />)}</ul></Group>}
      {!waiting && <Empty mood="happy" title="Nobody is waiting" actions={<Btn kind="soft" to="/bookings">See all bookings</Btn>}>New requests land here, and we email you too.</Empty>}
      {offered.length > 0 && <Group title="Waiting for the guest" note="You offered another time. It’s their turn to answer."><div className="k-card flush">{offered.map((b) => <RowLink key={b.id} to={bookingHref(b)} icon={<Avatar name={b.guestName} />} title={b.guestName} note={`Asked for ${whenOf(b)}`} end={<Status tone="warn">Waiting for the guest</Status>} />)}</div></Group>}
      {kept.length > 0 && <Group title="Tables you said yes to"><div className="k-card flush">{kept.map((r) => <RowLink key={r.id} to={`/bookings/request?table=${r.id}`} icon={<Avatar name={r.from} />} title={r.from} note={`Table for ${r.guests}, ${tableWhen(r)}`} />)}</div></Group>}
    </Page>
  );
}

export function RequestPage() {
  const table = useParam("table"), change = useParam("change");
  return table ? <TablePage key={table} id={table} /> : change ? <ChangePage key={change} id={change} /> : <BookingRequestPage />;
}
const Gone = () => <Page back={back} title="Request"><Empty mood="lost" title="We can’t find that request" actions={<Btn to="/bookings/requests">See all requests</Btn>}>It may have been withdrawn by the guest, or answered by someone on your team.</Empty></Page>;

function BookingRequestPage() {
  const byId = useParam("id"), byRef = useParam("ref"), id = byId ?? byRef ?? "", booking = useBooking(id);
  const gone = !id || (booking.error instanceof ApiError && [400, 404].includes(booking.error.status));
  return (
    <Ready what="this request" area="BOOKINGS">
      {!booking.data && gone ? <Gone />
        : <Loaded query={booking} what="this request">{(b) => <Request key={b.id} b={b} />}</Loaded>}
    </Ready>
  );
}

const REASONS = [
  { id: "full", title: "We’re full then", say: "We’re fully booked on those dates." }, { id: "closed", title: "We’re closed then", say: "We’re closed at that time." }, { id: "big", title: "The group is too big", say: "We can’t fit a group that size." },
  { id: "need", title: "We can’t meet a special request", say: "We can’t do what you asked for safely, and we’d rather tell you now." }, { id: "price", title: "The price was wrong", say: "The price you saw was out of date." }, { id: "other", title: "Something else", say: "" },
] as const;
type Reason = (typeof REASONS)[number]["id"];

/** Says no, with a reason the guest will read. */
function SayNo({ name, open, onClose, onSend, busy, error, instead, without, children }: { name: string; open: boolean; onClose: () => void; onSend: (reason: string, message: string) => void; busy: boolean; error: unknown; instead?: ReactNode; /** Reasons that don't fit. */ without?: Reason[]; children?: ReactNode }) {
  const [why, setWhy] = useState<Reason | null>(null), [text, setText] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title={`Decline ${name}’s request`} actions={<><Btn kind="danger" busy={busy} disabled={!why || !text.trim()} onClick={() => onSend(REASONS.find((r) => r.id === why)!.title, text.trim())}>Decline request</Btn>{instead}</>}>
      <div className="k-form">
        <PickOne label="Reason" value={why} onPick={(id) => { setWhy(id); setText(REASONS.find((x) => x.id === id)?.say ?? ""); }} items={REASONS.filter((x) => !without?.includes(x.id)).map((x) => ({ id: x.id, title: x.title }))} />
        {why && <TextArea label={`What ${name} will read`} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} error={!text.trim() ? "Tell them why, in a sentence." : undefined} />}
        {children}
        <Failed error={error} fallback="We couldn’t decline the request. Try again." />
      </div>
    </Sheet>
  );
}
/** No to a booking request. Also used for groups. */
export function DeclineSheet({ booking: b, open, onClose }: { booking: BookingDetail; open: boolean; onClose: () => void }) {
  const decline = useDeclineBooking(b.id), name = firstName(b.guestName), refund = b.decision.ifCancelled?.guestGetsBack;
  return (
    <SayNo name={name} open={open} onClose={onClose} busy={decline.isPending} error={!hasCode(decline.error, "REFUND_CHANGED") && decline.error} onSend={(reason, message) => decline.mutate({ reason, message, refund }, { onSuccess: onClose })}
      instead={b.decision.allowedActions.includes("RESCHEDULE") && <Btn kind="soft" to={`/bookings/reschedule?id=${b.id}`}>{b.stay ? "Offer other dates" : "Offer another time"}</Btn>}>
      {LIVE && <MoneyBack booking={b} name={name} error={decline.error} />}
    </SayNo>
  );
}

function Request({ b }: { b: BookingDetail }) {
  const show = useShow(), can = useCan(), allowed = useAllowed(b), direct = paysThem(b), accept = useAcceptBooking(b.id), zone = useMe().vendor.timezone;
  const [declining, setDeclining] = useState(show === "decline"), [sure, setSure] = useState(false);
  const name = firstName(b.guestName), what = wantOf(b), money = (n: number) => formatMoney(n, b.currency), check = b.decision.availability, room = !check || check.available;
  const chat = `/messages?with=${b.reference}&booking=${b.id}`, details = bookingHref({ ...b, status: "CONFIRMED" });
  const state = show && ["accepted", "declined", "proposed", "withdrawn"].includes(show) ? show : b.status === "CONFIRMED" ? "accepted" : b.status === "DECLINED" ? "declined" : b.status === "CANCELLED" ? "withdrawn" : b.status !== "REQUESTED" ? "past" : b.pendingReschedule ? "proposed" : "waiting";

  if (state === "accepted") return <Outcome mood="happy" title={`${name} is coming`} actions={<><Btn to={details}>View booking</Btn><Btn kind="soft" to={chat}>Say hello</Btn><Btn kind="soft" to="/bookings/requests">Next request</Btn></>} below={<Lines rows={[{ label: "They booked", value: what.replace(/^(an?|the) /, "").replace(/^./, (c) => c.toUpperCase()) }, { label: "When", value: whenOf(b) }, { label: "Booking", value: b.reference }]} total={{ label: LIVE ? "Price" : "Paid", value: wasFree(b) ? "Free" : money(b.totalAmount) }} />}>{LIVE ? `We’ve told ${name}.` : "We’ve sent the confirmation and taken the payment."} It’s in your bookings and your calendar.</Outcome>;
  if (state === "declined") return <Outcome mood="oops" title="Request declined" actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to="/bookings/availability">Check your availability</Btn></>}>{LIVE ? `We’ve told ${name}. ${refundWords(b, name)}` : `We’ve told ${name} and released the money we were holding.`} If you’re full or closed then, close those dates so nobody else asks for them.</Outcome>;
  if (state === "withdrawn" && LIVE) return <Outcome mood="lost" title={closedBy(b, name)} actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to={details}>View booking</Btn></>}>{closedWhy(b)}{refundWords(b, name)} There’s nothing left to answer.</Outcome>;
  if (state === "withdrawn") return <Outcome mood="lost" title={`${name} changed their mind`} actions={<Btn to="/bookings/requests">Back to requests</Btn>}>They withdrew this request before you answered. Nothing was charged and those dates are free again.</Outcome>;
  if (state === "proposed") {
    const p = b.pendingReschedule, price = offeredTotal(b), offer = p && (p.proposedCheckOutDate ? `${formatLongDate(p.proposedDate)} to ${formatLongDate(p.proposedCheckOutDate)}` : `${formatLongDate(p.proposedDate)} at ${p.startTime}`);
    return <Outcome mood="waiting" title={`Waiting for ${name}`} actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to={`/bookings/reschedule?id=${b.id}`}>Change what you offered</Btn><Btn kind="soft" to={chat}>Send a message</Btn></>} below={<Lines rows={[{ label: "They asked for", value: whenOf(b) }, { label: "You offered", value: offer ?? "Sat 16 to Tue 19 Jan 2027" }, ...(price !== null ? [{ label: "New price", value: money(price) }] : [])]} />}>We’ve sent what you offered. If {name} says yes, it’s booked. {LIVE ? "If not, you can still answer what they asked for first." : "If not, the money goes back to them."}</Outcome>;
  }
  if (state === "past") return <Page back={back} title={b.guestName}><Empty title="This one has been and gone" actions={<Btn to={details}>View booking</Btn>}>{b.reference} isn’t waiting for an answer any more. <Status tone={bookingTone[b.status]}>{b.statusLabel}</Status></Empty></Page>;

  const yes = () => accept.mutate({}, { onSettled: () => setSure(false) });
  const youGet = b.decision.ifCancelled?.youLose;
  const needs = [["Food", b.specialRequests.dietary], ["Access", b.specialRequests.accessibility]].filter(([, text]) => text);
  return (
    <Page back={back} title={`${name} would like ${what}`} intro={`${whenOf(b)}, for ${plural(b.partySize, "person", "people")}.`} actions={<Status tone="warn">Asked {at(b.customerNotifications.requestReceivedAt, zone)}</Status>}>
      <Split aside={
        <>
          <Group title="Payment"><Lines rows={b.items.map((i) => ({ label: `${i.name}, ${i.quantity} ${i.unitLabel}`, value: money(i.total) }))} total={{ label: LIVE ? "Price" : "On hold from the guest", value: wasFree(b) ? "Free" : money(b.totalAmount) }} />{(!LIVE || !direct) && !wasFree(b) && <p className="k-soft mt-3 text-sm">{youGet ? `You get ${money(youGet)}, after the BRDRS fee.` : "Your BRDRS fee shows in your earnings once you accept."}</p>}</Group>
          <Group title={`About ${name}`}><Lines rows={[{ label: "Name", value: b.guestName }, { label: "Email", value: b.guest.email ?? "Not given" }, { label: "Phone", value: b.guest.phone ?? "Not given" }, { label: "Booking", value: b.reference }]} /><div className="k-acts mt-5"><Btn small kind="soft" to={chat}>Message {name}</Btn></div></Group>
        </>
      }>
        {b.specialRequests.occasionAndNotes && <blockquote className="sell-quote">{b.specialRequests.occasionAndNotes}</blockquote>}
        {needs.length > 0 && <Lines rows={needs.map(([label, value]) => ({ label, value }))} />}
        {check && <Notice tone={room ? "good" : "warn"} title={check.headline} actions={room ? undefined : <Btn small kind="white" to="/bookings/availability">Change what you have free</Btn>}>{check.message}</Notice>}
        {can("BOOKINGS", "EDIT") && <>
          <div className="k-acts">
            {room && <Btn busy={accept.isPending} onClick={yes}>Accept</Btn>}
            {allowed.includes("RESCHEDULE") && <Btn kind={room ? "soft" : "fill"} to={`/bookings/reschedule?id=${b.id}`}>{b.stay ? "Offer other dates" : "Offer another time"}</Btn>}
            {!room && <Btn kind="soft" onClick={() => setSure(true)}>Accept anyway</Btn>}
            <Btn kind="ghost" onClick={() => setDeclining(true)}>Decline</Btn>
          </div>
          <Failed error={accept.error} fallback="We couldn’t accept the request. Try again." />
          <p className="k-soft leading-relaxed">{direct ? `Accepting confirms the booking straight away. ${b.payment.note}` : wasFree(b) ? `It’s free to book, so ${name} hasn’t paid anything. Accepting confirms it straight away.` : LIVE ? `${name} has already paid BRDRS. Accepting confirms the booking straight away. If you decline, they get everything back.` : "Accepting takes the payment and confirms the booking straight away. Declining lets go of the money we’re holding."}</p>
        </>}
      </Split>
      <DeclineSheet booking={b} open={declining} onClose={() => setDeclining(false)} />
      <Confirm open={sure} onClose={() => setSure(false)} title={`Take ${name} without the space?`} action="Accept anyway" busy={accept.isPending} onConfirm={yes}>{check?.message} Only accept if you’ve made room some other way.</Confirm>
    </Page>
  );
}

/** Somebody asking a restaurant for a table. No money changes hands, and a yes isn't a booking. */
function TablePage({ id }: { id: string }) {
  const waiting = useTableRequests("WAITING"), kept = useTableRequests("YES"), r = [...(waiting.data?.items ?? []), ...(kept.data?.items ?? [])].find((x) => x.id === id);
  return <Ready what="this request" area="BOOKINGS" query={[waiting, kept]}><TableAsk r={r} id={id} /></Ready>;
}
function TableAsk({ r: found, id }: { r?: TableRequest; id: string }) {
  const can = useCan(), zone = useMe().vendor.timezone, answer = useAnswerTable(id);
  const [text, setText] = useState(""), [declining, setDeclining] = useState(false), [done, setDone] = useState<{ yes: boolean; r: TableRequest } | null>(null);
  const r = done?.r ?? found;
  if (!r) return <Gone />;
  const name = firstName(r.from), send = (yes: boolean, message?: string) => answer.mutate({ yes, message: message || undefined }, { onSuccess: () => setDone({ yes, r }) });
  if (done) return (
    <Outcome mood={done.yes ? "happy" : "oops"} title={done.yes ? `${name} has a table` : "Request declined"} actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to="/bookings/availability">Check your availability</Btn></>} below={<Lines rows={[{ label: "Name", value: r.from }, { label: "When", value: tableWhen(r) }, { label: "People", value: r.guests }, { label: "Request", value: r.number }]} />}>
      We’ve told {name} by email and in the app. {done.yes ? "This isn’t a paid booking, so it doesn’t take seats off your availability. You’ll find it under Requests." : "If you’re full or closed then, close that time so nobody else asks for it."}
    </Outcome>
  );
  return (
    <Page back={back} title={r.status === "YES" ? `${name} has a table for ${r.guests}` : `${name} would like a table for ${r.guests}`} intro={`${tableWhen(r)}.`} actions={r.status === "YES" ? <Status tone="good">You said yes</Status> : <Status tone="warn">Asked {at(r.createdAt, zone)}</Status>}>
      <Split aside={<Group title="The request"><Lines rows={[{ label: "Name", value: r.from }, { label: "People", value: r.guests }, ...(r.branch ? [{ label: "Branch", value: r.branch.name }] : []), ...r.facts, { label: "Request", value: r.number }]} /></Group>}>
        {r.note && <blockquote className="sell-quote">{r.note}</blockquote>}
        {r.answer && <Notice title="What you told them">{r.answer}</Notice>}
        {can("BOOKINGS", "EDIT") && (r.status === "YES" ? <div className="k-acts"><Btn kind="soft" onClick={() => setDeclining(true)}>I can’t do it after all</Btn></div> : <>
          <TextArea label={`Message to ${name}`} hint="Optional. Where to go, or how long you keep a table." maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <Failed error={!declining && answer.error} fallback="We couldn’t send your answer. Try again." />
          <div className="k-acts"><Btn busy={answer.isPending} onClick={() => send(true, text.trim())}>Accept</Btn><Btn kind="ghost" onClick={() => setDeclining(true)}>Decline</Btn></div>
          <p className="k-soft leading-relaxed">There’s no payment with this. We tell {name} by email and in the app.</p>
        </>)}
      </Split>
      <SayNo name={name} open={declining} onClose={() => { setDeclining(false); answer.reset(); }} busy={answer.isPending} error={answer.error} without={["price"]} onSend={(_reason, message) => send(false, message)} />
    </Page>
  );
}

/** A guest who has booked and wants something different. */
function ChangePage({ id }: { id: string }) {
  const changes = useAskedChanges(), c = changes.data?.changes.find((x) => x.id === id);
  return <Ready what="this request" area="BOOKINGS" query={changes}><ChangeAsk c={c} id={id} /></Ready>;
}
function ChangeAsk({ c: found, id }: { c?: AskedChange; id: string }) {
  const can = useCan(), zone = useMe().vendor.timezone, answer = useAnswerChange(id);
  const [text, setText] = useState(""), [price, setPrice] = useState(0), [tried, setTried] = useState(false), [declining, setDeclining] = useState(false), [done, setDone] = useState<{ status: AskedChange["status"]; c: AskedChange } | null>(null);
  const c = done?.c ?? found;
  if (!c) return <Gone />;
  const { booking: b, needsPrice } = c, name = firstName(b.guestName), money = (n: number) => formatMoney(n, b.currency), view = <Btn kind="soft" to={`/bookings/details?id=${b.id}`}>View booking</Btn>;
  const send = (input: Parameters<typeof answer.mutate>[0]) => answer.mutate(input, { onSuccess: ({ status }) => setDone({ status, c }) });
  const yes = () => (needsPrice && !(price > 0 && price <= 1e9) ? setTried(true) : send({ answer: "ACCEPT", total: needsPrice ? price : undefined, reply: text.trim() || undefined }));
  if (done) return (
    <Outcome mood={done.status === "OFFERED" ? "waiting" : done.status === "ACCEPTED" ? "happy" : "oops"} title={done.status === "OFFERED" ? `Waiting for ${name}` : done.status === "ACCEPTED" ? "You said yes" : "The booking stays as it was"} actions={<><Btn to="/bookings/requests">Back to requests</Btn>{view}</>} below={<Lines rows={[{ label: "They asked for", value: c.words }, ...(needsPrice && done.status === "OFFERED" ? [{ label: "Your new price", value: money(price) }] : []), { label: "Booking", value: b.reference }]} />}>
      {done.status === "OFFERED" ? "We’ve sent them the new price. The booking stays as it is until they agree to it." : done.status === "ACCEPTED" ? `We’ve told ${name}.${c.kind === "OTHER" ? "" : " The booking has the new details."}` : `We’ve told ${name} by email and in the app.`}
    </Outcome>
  );
  return (
    <Page back={back} title={`${name} would like ${changeOf(c)}`} intro={`${b.option ?? b.title}, ${b.reference}.`} actions={<Status tone="warn">Asked {at(c.createdAt, zone)}</Status>}>
      <Split aside={
        <Group title="What they have now"><Lines rows={[...(b.from ? [{ label: "When", value: b.to ? dates(b.from, b.to) : `${longDay(b.from)}${b.time ? ` at ${b.time}` : ""}` }] : []), { label: "People", value: b.guests }]} total={{ label: "Price", value: money(Number(b.total)) }} /><div className="k-acts mt-5">{view}</div></Group>
      }>
        {c.note && <blockquote className="sell-quote">{c.note}</blockquote>}
        {c.kind !== "OTHER" && <Lines rows={[{ label: "They’d like", value: c.from && c.to ? `${dates(c.from, c.to)}, ${plural(nightsBetween(c.from, c.to), "night")}` : c.words }]} />}
        {can("BOOKINGS", "EDIT") && <>
          {c.from && c.to && <StayRoom c={{ ...c, from: c.from, to: c.to }} price={price} onPrice={(n) => { setPrice(n); setTried(false); }} error={!tried ? undefined : price ? "That’s more than BRDRS can take for one booking." : "Enter the price for the whole stay."} />}
          <TextArea label={`Message to ${name}`} hint="Optional." maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <Failed error={!declining && answer.error} fallback="We couldn’t send your answer. Try again." />
          <div className="k-acts"><Btn busy={answer.isPending} onClick={yes}>{needsPrice ? "Send the new price" : "Accept"}</Btn><Btn kind="ghost" onClick={() => setDeclining(true)}>Decline</Btn></div>
          <p className="k-soft leading-relaxed">{needsPrice ? `${name} sees the price, with BRDRS’s service fee added, and decides. If it’s more, they pay the difference then. If it’s less, the rest goes back to them.` : c.kind === "SIZE" ? `The price changes with the number. ${name} sees it before they agree.` : c.kind === "OTHER" ? "This only tells them yes. Nothing on the booking changes by itself." : `If the price stays the same, the booking changes straight away. If not, ${name} sees the new price first.`}</p>
        </>}
      </Split>
      <SayNo name={name} open={declining} onClose={() => { setDeclining(false); answer.reset(); }} busy={answer.isPending} error={answer.error} without={["price"]} onSend={(_reason, reply) => send({ answer: "DECLINE", reply })} />
    </Page>
  );
}
/** Whether there's room on the nights they want, and what a longer or shorter stay will cost. */
function StayRoom({ c, price, onPrice, error }: { c: AskedChange & { from: string; to: string }; price: number; onPrice: (n: number) => void; error?: string }) {
  const options = useStayRescheduleOptions(c.booking.id, c.from, c.to), money = (n: number) => formatMoney(n, c.booking.currency), usual = Number(options.data?.usualPrice ?? 0);
  return (
    <Loaded query={options} what="your rooms">{({ availability }) => <>
      <Notice tone={availability.available ? "good" : "warn"} title={availability.headline} actions={availability.available ? undefined : <Btn small kind="white" to="/bookings/availability">Change what you have free</Btn>}>{availability.message}</Notice>
      {c.needsPrice && <div className="max-w-sm"><MoneyField label={`Your price for ${plural(nightsBetween(c.from, c.to), "night")}`} code={c.booking.currency} value={price} onChange={onPrice} error={error} hint={`Your listing charges ${money(usual)} for those nights.`} /><div className="k-acts mt-3"><Btn small kind="soft" onClick={() => onPrice(Math.round(usual))}>Use {money(usual)}</Btn></div></div>}
    </>}</Loaded>
  );
}

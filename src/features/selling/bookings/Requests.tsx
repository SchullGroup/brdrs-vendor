"use client";
import { useState } from "react";
import { Avatar, Btn, Empty, Field, Lines, Notice, Outcome, Page, PickOne, Status, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { dates, firstName, longDay, money, nightsBetween, plural, TODAY, useParam, useShow } from "../lib";
import { PICS } from "../photos";
import { Group, Photo, Ready, Sheet, Split } from "../ui";
import { answer, useRequest, useRequests, type BookingRequest, type RequestState } from "./store";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const when = (r: BookingRequest) => (r.end ? dates(r.start, r.end) : `${longDay(r.start)}${r.time ? ` at ${r.time}` : ""}`);
const SAY: Record<RequestState, { name: string; tone: "good" | "warn" | "bad" | "plain" }> = { waiting: { name: "Waiting for you", tone: "warn" }, accepted: { name: "Accepted", tone: "good" }, declined: { name: "Declined", tone: "plain" }, proposed: { name: "Waiting for the guest", tone: "warn" }, withdrawn: { name: "Withdrawn", tone: "plain" } };

/** Everyone waiting for a yes or no. */
export function RequestsPage() {
  const show = useShow(), all = useRequests(), list = show === "empty" ? [] : all, open = list.filter((r) => r.state === "waiting"), rest = list.filter((r) => r.state !== "waiting");
  return (
    <Ready what="booking requests" area="BOOKINGS">
      <Page title="Requests" intro={open.length ? `${plural(open.length, "guest is", "guests are")} waiting for an answer. Their money is on hold until you decide.` : undefined}>
        {open.length > 0 && <ul className="sell-asks">{open.map((r) => (
          <li key={r.ref}><KitLink to={`/bookings/request?ref=${r.ref}`}>
            <Photo src={PICS[r.pic]} />
            <div><h2>{firstName(r.guest)} would like {r.what}</h2><p>{when(r)}. {r.listing}.</p><blockquote>{r.note}</blockquote></div>
            <span className="end"><b>{money(r.amount)}</b><small>Asked {r.asked.toLowerCase()}</small></span>
          </KitLink></li>
        ))}</ul>}
        {!open.length && <Empty mood="happy" title="Nobody’s waiting" actions={<><Btn to="/bookings">See all bookings</Btn><Btn kind="soft" to="/bookings/policies">Booking settings</Btn></>}>New requests show up here as soon as a guest asks.</Empty>}
        {rest.length > 0 && <Group title="Answered"><ul className="sell-docs">{rest.map((r) => <li key={r.ref} className="sell-doc"><div><b>{r.guest}, {r.what}</b><small>{when(r)}</small></div><Status tone={SAY[r.state].tone}>{SAY[r.state].name}</Status><Btn small kind="ghost" to={`/bookings/request?ref=${r.ref}`}>View</Btn></li>)}</ul></Group>}
      </Page>
    </Ready>
  );
}

export function RequestPage() {
  const ref = useParam("ref"), found = useRequest(ref), first = useRequests()[0], r = found ?? (ref ? undefined : first);
  // Bookings from the calendar clash aren't requests; the sample opens the same decline sheet for them.
  return <Ready what="this request" area="BOOKINGS">{r ? <Request key={r.ref} r={r} /> : <Page back={{ to: "/bookings/requests", label: "Requests" }} title="Request"><Empty mood="lost" title="We can’t find that request" actions={<Btn to="/bookings/requests">See all requests</Btn>}>It may have been withdrawn by the guest, or answered by someone on your team.</Empty></Page>}</Ready>;
}

const REASONS = [
  { id: "full", title: "We’re full then", say: "We’re fully booked on those dates." }, { id: "closed", title: "We’re closed then", say: "We’re closed at that time." }, { id: "big", title: "The group is too big", say: "We can’t fit a group that size." },
  { id: "need", title: "We can’t meet a special request", say: "We can’t do what you asked for safely, and we’d rather tell you now." }, { id: "price", title: "The price was wrong", say: "The price you saw was out of date." }, { id: "other", title: "Something else", say: "" },
] as const;

function Request({ r }: { r: BookingRequest }) {
  const show = useShow(), name = firstName(r.guest), state: RequestState = show === "accepted" || show === "declined" || show === "proposed" || show === "withdrawn" ? show : r.state;
  const [sheet, setSheet] = useState<"decline" | "propose" | null>(show === "decline" || show === "propose" ? show : null);
  const [why, setWhy] = useState<(typeof REASONS)[number]["id"] | null>(null), [text, setText] = useState("");
  const [start, setStart] = useState(r.start), [end, setEnd] = useState(r.end ?? ""), [time, setTime] = useState(r.time ?? ""), [note, setNote] = useState("");
  const back = { to: "/bookings/requests", label: "Requests" };
  const offer = r.end ? dates(start, end || start) : `${longDay(start)} at ${time}`, same = start === r.start && (r.end ? end === r.end : time === r.time), badDates = !!r.end && end <= start;

  if (state === "accepted") return <Outcome mood="happy" title={`${name} is coming`} actions={<><Btn to={`/messages?with=${r.ref}`}>Say hello</Btn><Btn kind="soft" to="/bookings/requests">Next request</Btn></>} below={<Lines rows={[{ label: r.listing, value: capital(r.what) }, { label: "When", value: when(r) }, { label: "Booking", value: r.ref }]} total={{ label: "Paid", value: money(r.amount) }} />}>We’ve sent the confirmation and taken the payment. It’s in your bookings and your calendar.</Outcome>;
  if (state === "declined") return <Outcome mood="oops" title="Request declined" actions={<><Btn to="/bookings/requests">Back to requests</Btn>{r.reason !== "full" && <Btn kind="soft" to="/listings">Check your calendar</Btn>}</>}>We’ve told {name} and released the money we were holding. {r.reason === "full" && "Close those dates in your calendar so nobody else asks for them."}</Outcome>;
  if (state === "proposed") return <Outcome mood="waiting" title={`Waiting for ${name}`} actions={<><Btn to="/bookings/requests">Back to requests</Btn><Btn kind="soft" to={`/messages?with=${r.ref}`}>Send a message</Btn></>} below={<Lines rows={[{ label: "They asked for", value: when(r) }, { label: "You offered", value: r.offer ?? "Sat 16 to Tue 19 Jan 2027" }]} />}>We’ve sent your new time. If {name} says yes, it’s booked. If not, the money goes back to them.</Outcome>;
  if (state === "withdrawn") return <Outcome mood="lost" title={`${name} changed their mind`} actions={<Btn to="/bookings/requests">Back to requests</Btn>}>They withdrew this request before you answered. Nothing was charged and those dates are free again.</Outcome>;

  return (
    <Page back={back} title={`${name} would like ${r.what}`} intro={`${when(r)}, for ${plural(r.people, "person", "people")}.`} actions={<Status tone="warn">Asked {r.asked.toLowerCase()}</Status>}>
      <Split aside={
        <>
          <Group title="Payment"><Lines rows={[...(r.end ? [{ label: plural(nightsBetween(r.start, r.end), "night"), value: money(r.amount) }] : [{ label: capital(r.what), value: money(r.amount) }]), { label: "BRDRS fee", value: "Shown in your earnings" }]} total={{ label: "On hold from the guest", value: money(r.amount) }} /></Group>
          <Group title={`About ${name}`}><div className="flex items-center gap-4"><Avatar name={r.guest} /><p className="leading-normal"><b className="block">{r.guest}</b><span className="k-soft">{r.from}. {r.trips ? `${plural(r.trips, "trip")} with BRDRS` : "First trip with BRDRS"}</span></p></div><div className="k-acts mt-5"><Btn small kind="soft" to={`/messages?with=${r.ref}`}>Message {name}</Btn></div></Group>
        </>
      }>
        <blockquote className="sell-quote">{r.note}</blockquote>
        <Notice tone={r.over ? "warn" : "good"} title={r.room} actions={r.over ? <Btn small kind="white" to="/listings/setup?id=roof&step=prices">Add {r.over} more seats</Btn> : undefined}>{r.over ? "Add more to accept this, or offer them another date." : `${r.listing}, ${when(r)}.`}</Notice>
        <div className="k-acts">{!r.over && <Btn onClick={() => answer(r.ref, { state: "accepted" })}>Accept</Btn>}<Btn kind={r.over ? "fill" : "soft"} onClick={() => setSheet("propose")}>Offer another time</Btn><Btn kind="ghost" onClick={() => setSheet("decline")}>Decline</Btn></div>
        <p className="k-soft leading-relaxed">Accepting takes the payment and confirms the booking straight away. Declining sends the money back.</p>
      </Split>

      <Sheet open={sheet === "decline"} onClose={() => setSheet(null)} title={`Decline ${name}’s request`} actions={<><Btn kind="danger" disabled={!why || (why === "other" && !text.trim())} onClick={() => { answer(r.ref, { state: "declined", reason: why ?? undefined }); setSheet(null); }}>Decline request</Btn><Btn kind="soft" onClick={() => setSheet("propose")}>Offer another time</Btn></>}>
        <div className="k-form">
          <PickOne label="Reason" value={why} onPick={(id) => { setWhy(id); setText(REASONS.find((x) => x.id === id)?.say ?? ""); }} items={REASONS.map((x) => ({ id: x.id, title: x.title }))} />
          {why && <TextArea label={`What ${name} will read`} value={text} onChange={(e) => setText(e.target.value)} error={why === "other" && !text.trim() ? "Tell them why, in a sentence." : undefined} />}
        </div>
      </Sheet>
      <Sheet open={sheet === "propose"} onClose={() => setSheet(null)} title="Offer another time" actions={<><Btn disabled={same || badDates} onClick={() => { answer(r.ref, { state: "proposed", offer }); setSheet(null); }}>Send offer</Btn><Btn kind="soft" onClick={() => setSheet(null)}>Cancel</Btn></>}>
        <div className="k-form">
          <p className="k-soft">{name} asked for {when(r)}.</p>
          {r.end ? <div className="k-two items-start"><Field label="Arrive" type="date" min={TODAY} value={start} onChange={(e) => setStart(e.target.value)} /><Field label="Leave" type="date" min={start} value={end} error={badDates ? "Leave after you arrive." : undefined} onChange={(e) => setEnd(e.target.value)} /></div>
            : <div className="k-two items-start"><Field label="Date" type="date" min={TODAY} value={start} onChange={(e) => setStart(e.target.value)} /><Field label="Time" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>}
          <TextArea label="Add a note" hint="Optional. A reason helps them say yes." value={note} onChange={(e) => setNote(e.target.value)} />
          {same && <p className="k-soft text-sm">Change the date or time to send an offer.</p>}
        </div>
      </Sheet>
    </Page>
  );
}

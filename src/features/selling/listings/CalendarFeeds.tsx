"use client";
import { useState } from "react";
import { CalendarSync, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Btn, Field, FormAlert, Select, Status } from "@/kit/kit";
import { useAllFeeds, useListingCalendars, useNewCalendarLink } from "@/lib/api/calendar";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { useShow } from "../lib";
import { Confirm, CopyBox, Sheet } from "../ui";
import { useFeeds, useFeedVerbs, type Feed } from "./calendar-store";
import type { Room } from "./model";

const SAY = { on: { tone: "good", name: "Connected" }, checking: { tone: "warn", name: "Checking" }, failed: { tone: "bad", name: "Not working" } } as const;
const PLACES = ["Airbnb", "Booking.com", "Google Calendar", "My own booking system", "Somewhere else"];
const badLink = (link: string) => (!link.trim() ? "Paste the calendar link." : !/^(https|webcal):\/\/\S+\.\S+/i.test(link.trim()) ? "That doesn’t look like a calendar link. It should start with https:// or webcal://" : "");
const lastRead = (f: Feed) => (f.checked ? `Last read ${f.checked}.` : "It hasn’t been read yet.");

/** Calendars from other sites, by iCal link. Dates booked there are closed here. Give it the rooms when each one can have its own. */
export function CalendarFeeds({ id, rooms: all = [] }: { id: string; rooms?: Room[] }) {
  const feeds = useFeeds(id), asked = useAllFeeds(), verbs = useFeedVerbs(id), show = useShow(), { busy, error, run, clear } = useSaving();
  const [open, setOpen] = useState<"new" | "link" | Feed | null>(show === "connect" ? "new" : null), [drop, setDrop] = useState<Feed | null>(null);
  const [from, setFrom] = useState(PLACES[0]), [link, setLink] = useState(""), [tried, setTried] = useState(false);
  // Other sites keep a calendar for each room, so a place with several can be matched up one by one.
  const rooms = LIVE && all.length > 1 ? all : [], [room, setRoom] = useState(""), only = rooms.find((r) => r.id === room);
  const wrong = badLink(link), fixing = typeof open === "object" ? open : null;
  const start = (what: "new" | "link" | Feed) => { setLink(typeof what === "string" ? "" : what.link); setRoom(typeof what === "string" ? "" : (what.option ?? "")); setTried(false); clear(); setOpen(what); };
  const save = async () => {
    if (wrong || !open) return setTried(true);
    if (await run(() => (fixing ? verbs.check(fixing.id, link.trim()) : verbs.add(from, link.trim(), room || undefined)), "Checking the calendar")) setOpen(null);
  };
  const disconnect = async () => { if (drop && (await run(() => verbs.remove(drop.id), "Calendar disconnected"))) setDrop(null); };
  const pickRoom = <Select label="Which room is it for?" value={room} onChange={(e) => setRoom(e.target.value)} hint={open === "link" ? undefined : `A date booked there closes ${only ? (only.count > 1 ? `all ${only.count} of them` : "it") : "every room"} here.`}><option value="">All of them</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>;
  return (
    <div className="k-form">
      {asked.isError && !asked.data && <p role="alert" className="k-soft">We couldn’t load the calendars you’ve connected. <button type="button" className="sell-link" onClick={() => asked.refetch()}>Try again</button></p>}
      {feeds.length > 0 && <ul className="sell-docs">{feeds.map((f) => (
        <li key={f.id} className="sell-doc flex-wrap">
          <CalendarSync aria-hidden className="size-6 flex-none text-(--ink)" />
          <div><b>{f.from}{f.option && rooms.length > 0 && `, ${rooms.find((r) => r.id === f.option)?.name ?? "one room"}`}</b><small>{f.state === "failed" ? (LIVE ? `${f.problem ?? "The link stopped working"}. ${lastRead(f)}` : `The link stopped working. Last read ${f.checked}.`) : f.state === "checking" ? "Reading its bookings…" : `Last checked ${f.checked}. We keep checking.`}</small></div>
          <Status tone={SAY[f.state].tone}>{SAY[f.state].name}</Status>
          <span className="flex">{f.state === "failed" ? <Btn small kind="white" onClick={() => start(f)}>Fix the link</Btn> : <button type="button" className="sell-icon" aria-label={`Check ${f.from} now`} title="Check now" onClick={() => tap(() => verbs.check(f.id))}><RefreshCw aria-hidden /></button>}<button type="button" className="sell-icon" aria-label={`Disconnect ${f.from}`} title="Disconnect" onClick={() => { clear(); setDrop(f); }}><Trash2 aria-hidden /></button></span>
        </li>
      ))}</ul>}
      <Btn kind="soft" small className="justify-self-start" onClick={() => start("new")}><Plus aria-hidden className="size-4" />Connect a calendar</Btn>
      {LIVE && <p className="k-soft">Another site needs your dates? <button type="button" className="sell-link" onClick={() => start("link")}>Get your BRDRS link</button></p>}
      <Sheet open={!!open && open !== "link"} onClose={() => setOpen(null)} title={open === "new" ? "Connect a calendar" : `Fix ${fixing?.from ?? ""}`} actions={<><Btn busy={busy} onClick={save}>{open === "new" ? "Connect" : "Try this link"}</Btn><Btn kind="soft" onClick={() => setOpen(null)}>Cancel</Btn></>}>
        <div className="k-form">
          {open === "new" ? <Select label="Where is it from?" value={from} onChange={(e) => setFrom(e.target.value)}>{PLACES.map((p) => <option key={p}>{p}</option>)}</Select> : <p className="k-soft">Links change when a listing is copied or reset. Get a new one from {fixing?.from} and paste it here.</p>}
          {open === "new" && rooms.length > 0 && pickRoom}
          <Field label="Calendar link" type="url" inputMode="url" value={link} error={tried ? wrong : undefined} hint="Look for “Export calendar” or “iCal link” in the other site’s calendar settings." placeholder="https://" onChange={(e) => setLink(e.target.value)} />
          <OurLink id={id} room={room} label="And paste this one there, so BRDRS bookings block dates too" />
          <FormAlert message={error} />
        </div>
      </Sheet>
      <Sheet open={open === "link"} onClose={() => setOpen(null)} title="Your BRDRS link" actions={<Btn kind="soft" onClick={() => setOpen(null)}>Done</Btn>}>
        <div className="k-form">
          <p className="k-soft leading-relaxed">Paste it into the other site’s calendar settings. It shows which dates are taken, never who took them.</p>
          {rooms.length > 0 && pickRoom}
          <OurLink id={id} room={room} label="Calendar link" renew />
        </div>
      </Sheet>
      <Confirm open={!!drop} onClose={() => setDrop(null)} danger busy={busy} title={`Disconnect ${drop?.from ?? ""}?`} action="Disconnect" onConfirm={disconnect}>Bookings made there won’t close dates here any more, so you could be booked twice. Dates already closed stay closed.{error && drop && <FormAlert message={error} />}</Confirm>
    </div>
  );
}

/** The private address other sites read this listing's dates from. */
function OurLink({ id, room, label, renew }: { id: string; room: string; label: string; renew?: boolean }) {
  const q = useListingCalendars(id, room || undefined), again = useNewCalendarLink(id), [sure, setSure] = useState(false);
  if (!LIVE) return <CopyBox label={label} text={`https://example.com/ical/${id}.ics`} />;
  if (!q.data) return q.isError ? <p className="k-soft">We couldn’t load your BRDRS link. <button type="button" className="sell-link" onClick={() => q.refetch()}>Try again</button></p> : <p className="k-soft">Loading your BRDRS link…</p>;
  return (
    <>
      <CopyBox label={label} text={q.data.link.url} />
      {renew && <p className="k-soft">{q.data.link.readAt ? "Another site is reading it." : "No other site has read it yet."} If somebody has it who shouldn’t, <button type="button" className="sell-link" onClick={() => setSure(true)}>make a new one</button>.</p>}
      <Confirm open={sure} onClose={() => setSure(false)} danger busy={again.isPending} title="Make a new link?" action="Make a new link" onConfirm={async () => { if (await tap(() => again.mutateAsync(room || undefined), "New link made")) setSure(false); }}>The old one stops working at once. Paste the new one everywhere you used it, or your BRDRS bookings won’t block dates there.</Confirm>
    </>
  );
}

"use client";
import { useState } from "react";
import { CalendarSync, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Btn, Field, Select, Status } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useShow } from "../lib";
import { Confirm, CopyBox, Sheet } from "../ui";
import { addFeed, checkFeed, removeFeed, useFeeds, type Feed } from "./calendar-store";

const SAY = { on: { tone: "good", name: "Connected" }, checking: { tone: "warn", name: "Checking" }, failed: { tone: "bad", name: "Not working" } } as const;
const PLACES = ["Airbnb", "Booking.com", "Google Calendar", "My own booking system", "Somewhere else"];
const badLink = (link: string) => (!link.trim() ? "Paste the calendar link." : !/^(https|webcal):\/\/\S+\.\S+/i.test(link.trim()) ? "That doesn’t look like a calendar link. It should start with https:// or webcal://" : "");

/** Calendars from other sites, by iCal link. Dates booked there are closed here. */
export function CalendarFeeds({ id }: { id: string }) {
  const feeds = useFeeds(id), show = useShow();
  const [open, setOpen] = useState<"new" | Feed | null>(show === "connect" ? "new" : null), [drop, setDrop] = useState<Feed | null>(null);
  const [from, setFrom] = useState(PLACES[0]), [link, setLink] = useState(""), [tried, setTried] = useState(false);
  const wrong = badLink(link);
  const start = (what: "new" | Feed) => { setLink(what === "new" ? "" : what.link); setTried(false); setOpen(what); };
  const save = () => {
    if (wrong || !open) return setTried(true);
    if (open === "new") addFeed(id, from, link.trim()); else checkFeed(id, open.id, link.trim());
    setOpen(null);
    toast("Checking the calendar");
  };
  return (
    <div className="k-form">
      {feeds.length > 0 && <ul className="sell-docs">{feeds.map((f) => (
        <li key={f.id} className="sell-doc flex-wrap">
          <CalendarSync aria-hidden className="size-6 flex-none text-(--ink)" />
          <div><b>{f.from}</b><small>{f.state === "failed" ? `The link stopped working. Last read ${f.checked}.` : f.state === "checking" ? "Reading its bookings…" : `Last checked ${f.checked}. We keep checking.`}</small></div>
          <Status tone={SAY[f.state].tone}>{SAY[f.state].name}</Status>
          <span className="flex">{f.state === "failed" ? <Btn small kind="white" onClick={() => start(f)}>Fix the link</Btn> : <button type="button" className="sell-icon" aria-label={`Check ${f.from} now`} title="Check now" onClick={() => checkFeed(id, f.id)}><RefreshCw aria-hidden /></button>}<button type="button" className="sell-icon" aria-label={`Disconnect ${f.from}`} title="Disconnect" onClick={() => setDrop(f)}><Trash2 aria-hidden /></button></span>
        </li>
      ))}</ul>}
      <Btn kind="soft" small className="justify-self-start" onClick={() => start("new")}><Plus aria-hidden className="size-4" />Connect a calendar</Btn>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open === "new" ? "Connect a calendar" : `Fix ${open?.from ?? ""}`} actions={<><Btn onClick={save}>{open === "new" ? "Connect" : "Try this link"}</Btn><Btn kind="soft" onClick={() => setOpen(null)}>Cancel</Btn></>}>
        <div className="k-form">
          {open === "new" ? <Select label="Where is it from?" value={from} onChange={(e) => setFrom(e.target.value)}>{PLACES.map((p) => <option key={p}>{p}</option>)}</Select> : <p className="k-soft">Links change when a listing is copied or reset. Get a new one from {open?.from} and paste it here.</p>}
          <Field label="Calendar link" type="url" inputMode="url" value={link} error={tried ? wrong : undefined} hint="Look for “Export calendar” or “iCal link” in the other site’s calendar settings." placeholder="https://" onChange={(e) => setLink(e.target.value)} />
          {/* TODO(backend): a private link for each listing. */}
          <CopyBox label="And paste this one there, so BRDRS bookings block dates too" text={`https://example.com/ical/${id}.ics`} />
        </div>
      </Sheet>
      <Confirm open={!!drop} onClose={() => setDrop(null)} danger title={`Disconnect ${drop?.from ?? ""}?`} action="Disconnect" onConfirm={() => { if (drop) removeFeed(id, drop.id); setDrop(null); toast("Calendar disconnected"); }}>Bookings made there won’t close dates here any more, so you could be booked twice. Dates already closed stay closed.</Confirm>
    </div>
  );
}

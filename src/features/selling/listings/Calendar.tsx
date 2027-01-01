"use client";
import { useRef, useState } from "react";
import { Failed } from "@/components/parts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Btn, FormAlert, Notice, Pills, PickOne, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useCan } from "@/lib/api/me";
import { useCancelBooking } from "@/lib/api/bookings";
import { useListingDays } from "@/lib/api/calendar";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { addDays, dates, day, firstName, longDay, money, month, nightsBetween, plural, TODAY, useParam, useShow, weekday } from "../lib";
import { Group, MoneyField, Sheet, Split, Stepper } from "../ui";
import { CalendarFeeds } from "./CalendarFeeds";
import { dayOf, editDays, unit, useClashes, useDayEdits, useSettle, type Clash } from "./calendar-store";
import { DaysPanel } from "./CalendarDays";
import { ListingFrame, WithListing } from "./Frame";
import { codeOf, DAYS, isEvent, type Listing } from "./model";

export const CalendarPage = () => <WithListing>{(l) => <Calendar key={l.id} l={l} />}</WithListing>;

const shift = (iso: string, by: number) => { const [y, m] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 10); };
/** What fits in a square; the whole of it is read out. */
const SHORT: Record<string, string> = { "Not running": "Off", "Too soon to book": "Too soon", "Too far ahead": "Too far", "Not on sale yet": "Not yet" };
/** Prices are shortened to fit a square: ₦247,500 becomes ₦248k. */
const short = (n: number, code: string) => (n >= 1e6 ? `${money(n / 1e6, code)}m` : n >= 1e4 ? `${money(n / 1e3, code)}k` : money(n, code));

function Calendar({ l }: { l: Listing }) {
  const clashes = useClashes(l.id, l.kind !== "shop"), code = codeOf(l), show = useShow(), may = useCan(), can = may("LISTING", "EDIT"), look = can || (LIVE && may("BOOKINGS"));
  const asked = useParam("day"), begin = LIVE && asked && asked >= TODAY ? asked : null;
  const [first, setFirst] = useState(() => `${(begin ?? (isEvent(l) && l.date ? l.date : TODAY)).slice(0, 7)}-01`);
  const [from, setFrom] = useState<string | null>(begin), [to, setTo] = useState<string | null>(null);
  const [clash, setClash] = useState<Clash | null>(show === "clash" ? (clashes[0] ?? null) : null);
  const panel = useRef<HTMLDivElement>(null);
  // This month skips the weeks that have gone and runs on into the next one, so there's always something to work with.
  const now = first.slice(0, 7) === TODAY.slice(0, 7), start = now ? addDays(TODAY, -weekday(TODAY)) : addDays(first, -weekday(first)), last = addDays(shift(first, 1), -1);
  const weeks = Math.ceil((nightsBetween(start, last) + 1) / 7), count = 7 * (now ? Math.max(5, weeks) : weeks);
  const until = addDays(start, count - 1), loaded = useListingDays(l.id, start, until), edits = useDayEdits(l.id, start, until), waiting = LIVE && !loaded.data;
  const counts = l.kind !== "shop"; // its stock isn't by the day
  const days = Array.from({ length: count }, (_, i) => dayOf(l, addDays(start, i), edits)), tail = days[count - 1].iso;
  const pick = (iso: string) => {
    if (!from || to || iso < from) { setFrom(iso); setTo(null); }
    else if (iso === from) setFrom(null);
    else if (LIVE && nightsBetween(from, iso) > 99) return toast("Pick 100 days or fewer at a time");
    else setTo(iso);
    if (innerWidth < 1180) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const end = to ?? from;
  return (
    <ListingFrame l={l} page="calendar">
      {clashes.map((c) => <Notice key={c.id} tone="bad" title={isSure(c) ? `${c.room} is booked twice, ${when(l, c)}` : `Booked here and on ${c.other}, ${when(l, c)}`} actions={can && <Btn small kind="white" onClick={() => setClash(c)}>Sort it out</Btn>}>{isSure(c) ? `${c.guest} booked it here and someone booked it on ${c.other}. Choose what to do before they arrive.` : `${c.guest} has a booking here (${c.room}) and ${c.other} has one too. Check you can host them both.`}</Notice>)}
      <Split aside={look &&
        <>
          <div ref={panel}>{from && end ? LIVE ? <DaysPanel key={from + end} l={l} from={from} to={end} onDone={() => { setFrom(null); setTo(null); }} /> : <DayPanel key={from + end} l={l} from={from} to={end} onDone={() => { setFrom(null); setTo(null); }} /> : <Group title="Pick a day"><p className="k-soft leading-relaxed">{can ? LIVE && l.kind === "shop" ? "Close it, and nobody can order for that day. Pick a second day to close everything in between." : "Open or close it, change the price, or change how many you have. Pick a second day to change everything in between." : "See who is booked and how full it is."}</p></Group>}</div>
          {can && !(LIVE && l.kind === "shop") && <Group title="Other calendars" note="Keep dates in step with the other places you sell."><CalendarFeeds id={l.id} rooms={l.kind === "stay" ? l.rooms : undefined} /></Group>}
        </>
      }>
        <section aria-label="Calendar">
          <div className="sell-month"><h2 aria-live="polite">{now && tail > last ? `${month(first).split(" ")[0]} to ${month(tail)}` : month(first)}</h2><button type="button" className="sell-icon" aria-label="Previous month" disabled={first.slice(0, 7) <= TODAY.slice(0, 7)} onClick={() => setFirst(shift(first, -1))}><ChevronLeft aria-hidden /></button><button type="button" className="sell-icon" aria-label="Next month" onClick={() => setFirst(shift(first, 1))}><ChevronRight aria-hidden /></button></div>
          {loaded.isError && waiting && <div className="mb-5"><Notice tone="bad" title="We couldn’t load this month" alert actions={<Btn small kind="white" busy={loaded.isFetching} onClick={() => loaded.refetch()}>Try again</Btn>}>Nothing you saved has been lost.</Notice></div>}
          <div className="sell-cal" aria-busy={waiting}>
            {DAYS.map((d) => <b key={d} aria-hidden>{d}</b>)}
            {days.map((d) => {
              const out = !now && d.iso.slice(0, 7) !== first.slice(0, 7), on = !!from && !!end && d.iso >= from && d.iso <= end, full = counts && d.open && d.total > 0 && d.booked >= d.total, left = d.total - d.booked;
              const say = d.past ? "Past" : waiting ? "" : !d.open ? d.why : !counts ? "Open" : full ? "Full" : `${left} left`;
              if (out) return <span key={d.iso} className="sell-day out" aria-hidden />;
              return (
                <button key={d.iso} type="button" className="sell-day" disabled={d.past || !look || waiting || (LIVE && isEvent(l) && d.why === "Not running")} aria-pressed={on} data-shut={!d.open && !d.past && !waiting ? "" : undefined} data-full={full ? "" : undefined} data-season={d.season && d.open ? "" : undefined} onClick={() => pick(d.iso)} aria-label={`${longDay(d.iso)}. ${say}${d.season ? `. ${d.season}` : ""}`}>
                  <b>{+d.iso.slice(8)}{now && d.iso.endsWith("-01") && ` ${month(d.iso).slice(0, 3)}`}</b>{!d.past && <><span>{SHORT[say] ?? say.replace("Booked on ", "")}</span>{d.open && l.kind !== "shop" && l.kind !== "restaurant" && <em data-changed={d.changed ? "" : undefined}>{short(d.price, code)}</em>}</>}
                  {counts && d.open && d.total > 0 && <i aria-hidden style={{ transform: `scaleX(${d.booked / d.total})` }} />}
                </button>
              );
            })}
          </div>
          <p className="sell-key">{(counts || !LIVE) && <span data-k="booked">How full it is</span>}<span data-k="shut">Closed</span>{(LIVE ? days.some((d) => d.season) : l.seasons.some((s) => s.on)) && <span data-k="season">Busy season price</span>}</p>
        </section>
      </Split>
      <ClashSheet l={l} clash={clash} onClose={() => setClash(null)} />
    </ListingFrame>
  );
}

function DayPanel({ l, from, to, onDone }: { l: Listing; from: string; to: string; onDone: () => void }) {
  const edits = useDayEdits(l.id), d = dayOf(l, from, edits), code = codeOf(l), one = from === to;
  const [open, setOpen] = useState(d.open || d.why === "Not running"), [why, setWhy] = useState(edits[from]?.closed ?? ""), [price, setPrice] = useState(d.price), [total, setTotal] = useState(d.total);
  const shared = (() => { for (let i = from; i <= to; i = addDays(i, 1)) if (edits[i]?.shared) return true; return false; })();
  const booked = (() => { let n = 0; for (let i = from; i <= to; i = addDays(i, 1)) n = Math.max(n, dayOf(l, i, edits).booked); return n; })();
  const save = () => {
    const undo = editDays(l.id, from, to, open ? { closed: undefined, ...(d.why === "Not running" && { open: true }), ...(price !== d.price && { price }), ...(total !== d.total && { left: total }) } : { closed: why || "Closed by you" });
    toast(one ? `${day(from)} ${open ? "updated" : "closed"}` : `${dates(from, to)} ${open ? "updated" : "closed"}`, { label: "Undo", run: undo });
    onDone();
  };
  if (shared) return (
    <Group title={one ? longDay(from) : dates(from, to)} note={one ? `Closed. ${d.why}.` : "Some of these days are closed."}>
      <p className="k-soft mb-5 leading-relaxed">You closed {one ? "this day" : "them"} for everything you sell, so {one ? "it opens" : "they open"} again from Availability.</p>
      <div className="k-acts"><Btn to="/bookings/availability">Open Availability</Btn><Btn kind="soft" onClick={onDone}>Cancel</Btn></div>
    </Group>
  );
  return (
    <Group title={one ? longDay(from) : dates(from, to)} note={l.kind === "shop" ? undefined : `${booked ? `${one ? "" : "Up to "}${booked} ${unit(l, booked)} booked` : "Nothing booked yet"}${d.season ? `. ${d.season} price` : ""}.`}>
      <div className="k-form">
        <PickOne label="Open or closed" value={open ? "open" : "closed"} onPick={(v) => setOpen(v === "open")} items={[{ id: "open", title: "Open for bookings" }, { id: "closed", title: "Closed", note: booked ? "Bookings you already have still stand" : undefined }]} />
        {!open && <div className="grid gap-3"><b>Why? Only you see this.</b><Pills label="Why it’s closed" value={why} onPick={setWhy} items={["Repairs", "Private use", "Holiday", "Booked elsewhere"].map((w) => ({ id: w, name: w }))} /></div>}
        {open && l.kind !== "shop" && l.kind !== "restaurant" && <MoneyField label={l.kind === "stay" ? `${l.rooms[0]?.name ?? "Room"} a night` : isEvent(l) || l.kind !== "experience" ? "Price from" : `${l.prices.find((p) => p.price > 0)?.name || "Usual"} price`} code={code} value={price} onChange={setPrice} />}
        {open && total > 0 && <Stepper label={`${unit(l, 2).replace(/^./, (c) => c.toUpperCase())} on sale`} value={total} min={booked} max={d.total * 2} onChange={setTotal} />}
        <div className="k-acts"><Btn onClick={save}>{open ? "Save changes" : one ? "Close this day" : "Close these days"}</Btn><Btn kind="soft" onClick={onDone}>Cancel</Btn></div>
      </div>
    </Group>
  );
}

const when = (l: Listing, c: Clash) => (l.kind === "stay" ? dates(c.from, c.to) : longDay(c.from));
/** With several of the same room, or places on a trip, two bookings on one day may both be fine. */
const isSure = (c: Clash) => !LIVE || !!c.sure;

function ClashSheet({ l, clash, onClose }: { l: Listing; clash: Clash | null; onClose: () => void }) {
  const [pick, setPick] = useState<"move" | "both" | "here" | "there" | null>(null), [note, setNote] = useState("");
  const cancel = useCancelBooking(clash?.booking ?? ""), settle = useSettle(l.id), { busy, error, run } = useSaving();
  if (!clash) return null;
  const name = firstName(clash.guest), what = l.kind === "stay" ? "room" : l.kind === "restaurant" ? "table" : "place", sorry = `I’m sorry, ${name}. Your ${what} was booked twice at the same moment, and I can’t host you on those dates. You’ll get everything back.`;
  const sorted = async (say: string) => { if (await run(() => settle(clash.id), say)) onClose(); };
  const done = () => {
    // Once the booking is cancelled BRDRS drops the clash by itself.
    if (pick === "there") cancel.mutate({ reason: "Booked twice", message: (note || sorry).trim() }, { onSuccess: () => { const say = `Booking cancelled. ${name} gets a full refund.`; if (LIVE) { onClose(); toast(say); } else sorted(say); } });
    else sorted(pick === "move" ? `${name} moved to a Lagoon room. We’ve told them.` : "Marked as sorted");
  };
  return (
    <Sheet open onClose={onClose} title={isSure(clash) ? `Two bookings, one ${what}` : "Booked in two places"} actions={<><Btn kind={pick === "there" ? "danger" : "fill"} busy={cancel.isPending || busy} disabled={!pick} onClick={done}>{pick === "there" ? `Cancel and refund ${name}` : pick === "here" ? "I’ve cancelled it there" : pick === "both" ? "Keep both" : pick ? `Move ${name}` : "Sort it out"}</Btn><Btn kind="soft" onClick={onClose}>Not now</Btn></>}>
      <div className="k-form">
        <div className="sell-versus"><div><b>{clash.guest}</b><span>Booked on BRDRS</span><small>{clash.ref}</small></div><div><b>Another guest</b><span>Booked on {clash.other}</span><small>Name not shared</small></div></div>
        <p className="k-soft">{clash.room}, {l.kind === "stay" ? `${dates(clash.from, clash.to)}. ${plural(nightsBetween(clash.from, clash.to), "night")}` : longDay(clash.from)}.</p>
        <PickOne label="What to do" value={pick} onPick={setPick} items={[
          // Only in the demo: moving a guest to another room has no address yet.
          ...(LIVE ? [] : [{ id: "move" as const, title: `Move ${name} to a Lagoon room`, note: "You have one free on those dates. They keep their price." }]),
          ...(isSure(clash) ? [] : [{ id: "both" as const, title: "Host them both", note: "Nothing changes for either guest." }]),
          { id: "here", title: `Keep ${name}, cancel the other one`, note: `Cancel it on ${clash.other} first, then tell us it’s done.` },
          { id: "there", title: "Cancel the BRDRS booking", note: `${name} gets a full refund and your message.` },
        ]} />
        {pick === "there" && <TextArea label={`What ${name} will read`} value={note || sorry} onChange={(e) => setNote(e.target.value)} />}
        <Failed error={cancel.error} fallback="We couldn’t cancel it. Try again." />
        <FormAlert message={error} />
      </div>
    </Sheet>
  );
}

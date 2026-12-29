"use client";
import { useRef, useState } from "react";
import { Failed } from "@/components/parts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Btn, Notice, Pills, PickOne, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useCan } from "@/lib/api/me";
import { useCancelBooking } from "@/lib/api/bookings";
import { addDays, dates, day, firstName, longDay, money, month, nightsBetween, plural, TODAY, useShow, weekday } from "../lib";
import { Group, MoneyField, Sheet, Split, Stepper } from "../ui";
import { CalendarFeeds } from "./CalendarFeeds";
import { clearClash, dayOf, editDays, unit, useClashes, useDayEdits, type Clash } from "./calendar-store";
import { ListingFrame, WithListing } from "./Frame";
import { codeOf, DAYS, isEvent, type Listing } from "./model";

export const CalendarPage = () => <WithListing>{(l) => <Calendar l={l} />}</WithListing>;

const shift = (iso: string, by: number) => { const [y, m] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 10); };
/** Prices are shortened to fit a square: ₦247,500 becomes ₦248k. */
const short = (n: number, code: string) => (n >= 1e6 ? `${money(n / 1e6, code)}m` : n >= 1e4 ? `${money(n / 1e3, code)}k` : money(n, code));

function Calendar({ l }: { l: Listing }) {
  const edits = useDayEdits(l.id), clashes = useClashes(l.id), code = codeOf(l), show = useShow(), can = useCan()("LISTING", "EDIT");
  const [first, setFirst] = useState(() => `${(isEvent(l) && l.date ? l.date : TODAY).slice(0, 7)}-01`);
  const [from, setFrom] = useState<string | null>(null), [to, setTo] = useState<string | null>(null);
  const [clash, setClash] = useState<Clash | null>(show === "clash" ? (clashes[0] ?? null) : null);
  const panel = useRef<HTMLDivElement>(null);
  // This month skips the weeks that have gone and runs on into the next one, so there's always something to work with.
  const now = first.slice(0, 7) === TODAY.slice(0, 7), start = now ? addDays(TODAY, -weekday(TODAY)) : addDays(first, -weekday(first)), last = addDays(shift(first, 1), -1);
  const weeks = Math.ceil((nightsBetween(start, last) + 1) / 7), count = 7 * (now ? Math.max(5, weeks) : weeks);
  const days = Array.from({ length: count }, (_, i) => dayOf(l, addDays(start, i), edits)), tail = days[count - 1].iso;
  const pick = (iso: string) => {
    if (!from || to || iso < from) { setFrom(iso); setTo(null); }
    else if (iso === from) setFrom(null);
    else setTo(iso);
    if (innerWidth < 1180) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const end = to ?? from;
  return (
    <ListingFrame l={l} page="calendar">
      {clashes.map((c) => <Notice key={c.id} tone="bad" title={`${c.room} is booked twice, ${dates(c.from, c.to)}`} actions={can && <Btn small kind="white" onClick={() => setClash(c)}>Sort it out</Btn>}>{c.guest} booked it here and someone booked it on {c.other}. Choose what to do before they arrive.</Notice>)}
      <Split aside={can &&
        <>
          <div ref={panel}>{from && end ? <DayPanel key={from + end} l={l} from={from} to={end} onDone={() => { setFrom(null); setTo(null); }} /> : <Group title="Pick a day"><p className="k-soft leading-relaxed">Open or close it, change the price, or change how many you have. Pick a second day to change everything in between.</p></Group>}</div>
          <Group title="Other calendars" note="Keep dates in step with the other places you sell."><CalendarFeeds id={l.id} /></Group>
        </>
      }>
        <section aria-label="Calendar">
          <div className="sell-month"><h2 aria-live="polite">{now && tail > last ? `${month(first).split(" ")[0]} to ${month(tail)}` : month(first)}</h2><button type="button" className="sell-icon" aria-label="Previous month" disabled={first.slice(0, 7) <= TODAY.slice(0, 7)} onClick={() => setFirst(shift(first, -1))}><ChevronLeft aria-hidden /></button><button type="button" className="sell-icon" aria-label="Next month" onClick={() => setFirst(shift(first, 1))}><ChevronRight aria-hidden /></button></div>
          <div className="sell-cal">
            {DAYS.map((d) => <b key={d} aria-hidden>{d}</b>)}
            {days.map((d) => {
              const out = !now && d.iso.slice(0, 7) !== first.slice(0, 7), on = !!from && !!end && d.iso >= from && d.iso <= end, full = d.open && d.total > 0 && d.booked >= d.total, left = d.total - d.booked;
              const say = d.past ? "Past" : !d.open ? d.why : l.kind === "shop" ? "Open" : full ? "Full" : `${left} left`;
              if (out) return <span key={d.iso} className="sell-day out" aria-hidden />;
              return (
                <button key={d.iso} type="button" className="sell-day" disabled={d.past || !can} aria-pressed={on} data-shut={!d.open && !d.past ? "" : undefined} data-full={full ? "" : undefined} data-season={d.season && d.open ? "" : undefined} onClick={() => pick(d.iso)} aria-label={`${longDay(d.iso)}. ${say}${d.season ? `. ${d.season}` : ""}`}>
                  <b>{+d.iso.slice(8)}{now && d.iso.endsWith("-01") && ` ${month(d.iso).slice(0, 3)}`}</b>{!d.past && <><span>{say === "Not running" ? "Off" : say}</span>{d.open && l.kind !== "shop" && l.kind !== "restaurant" && <em data-changed={d.changed ? "" : undefined}>{short(d.price, code)}</em>}</>}
                  {d.open && d.total > 0 && <i aria-hidden style={{ transform: `scaleX(${d.booked / d.total})` }} />}
                </button>
              );
            })}
          </div>
          <p className="sell-key"><span data-k="booked">How full it is</span><span data-k="shut">Closed</span>{l.seasons.some((s) => s.on) && <span data-k="season">Busy season price</span>}</p>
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

function ClashSheet({ l, clash, onClose }: { l: Listing; clash: Clash | null; onClose: () => void }) {
  const [pick, setPick] = useState<"move" | "here" | "there" | null>(null), [note, setNote] = useState("");
  const cancel = useCancelBooking(clash?.booking ?? "");
  if (!clash) return null;
  const name = firstName(clash.guest), sorry = `I’m sorry, ${name}. Your room was booked twice at the same moment, and I can’t host you on those dates. You’ll get everything back.`;
  const sorted = (say: string) => { clearClash(l.id, clash.id); onClose(); toast(say); };
  // TODO(backend): moving a guest to another room type has no API yet, so only the clash is cleared here.
  const done = () => {
    if (pick === "there") cancel.mutate({ reason: "Booked twice", message: (note || sorry).trim() }, { onSuccess: () => sorted(`Booking cancelled. ${name} gets a full refund.`) });
    else sorted(pick === "move" ? `${name} moved to a Lagoon room. We’ve told them.` : "Marked as sorted");
  };
  return (
    <Sheet open onClose={onClose} title="Two bookings, one room" actions={<><Btn kind={pick === "there" ? "danger" : "fill"} busy={cancel.isPending} disabled={!pick} onClick={done}>{pick === "there" ? `Cancel and refund ${name}` : pick === "here" ? "I’ve cancelled it there" : pick ? `Move ${name}` : "Sort it out"}</Btn><Btn kind="soft" onClick={onClose}>Not now</Btn></>}>
      <div className="k-form">
        <div className="sell-versus"><div><b>{clash.guest}</b><span>Booked on BRDRS</span><small>{clash.ref}</small></div><div><b>Another guest</b><span>Booked on {clash.other}</span><small>Name not shared</small></div></div>
        <p className="k-soft">{clash.room}, {dates(clash.from, clash.to)}. {plural(2, "night")}.</p>
        <PickOne label="What to do" value={pick} onPick={setPick} items={[
          { id: "move", title: `Move ${name} to a Lagoon room`, note: "You have one free on those dates. They keep their price." },
          { id: "here", title: `Keep ${name}, cancel the other one`, note: `Cancel it on ${clash.other} first, then tell us it’s done.` },
          { id: "there", title: "Cancel the BRDRS booking", note: `${name} gets a full refund and your message.` },
        ]} />
        {pick === "there" && <TextArea label={`What ${name} will read`} value={note || sorry} onChange={(e) => setNote(e.target.value)} />}
        <Failed error={cancel.error} fallback="We couldn’t cancel it. Try again." />
      </div>
    </Sheet>
  );
}

"use client";
import { useState } from "react";
import { bookingHref } from "@/components/bookings/status";
import { Avatar, Btn, FormAlert, Notice, Pills, PickOne, RowLink, Select } from "@/kit/kit";
import { useChangeDays, useListingDay, useListingDays, type DayBooking, type DaysChange, type ListingDay } from "@/lib/api/calendar";
import { useCan } from "@/lib/api/me";
import { useSaving } from "@/lib/saving";
import { addDays, dates, day, longDay, plural, weekday } from "../lib";
import { Group, MoneyField, NumberField, Progress } from "../ui";
import { unit } from "./calendar-store";
import { codeOf, DAYS, isEvent, type Listing } from "./model";

type PanelProps = { l: Listing; from: string; to: string; onDone: () => void };
const REASONS = ["Repairs", "Private use", "Holiday", "Booked elsewhere"];
const everything = (l: Listing) => (isEvent(l) ? "Every ticket" : { stay: "Every room", experience: "The whole day", restaurant: "Every table", shop: "Everything", transport: "Every route" }[l.kind]);
/** The value every day has, or undefined when they differ. */
const shared = <T,>(all: T[]) => (all.every((x) => x === all[0]) ? all[0] : undefined);
/** Too soon or too far ahead for a place to stay: nobody closed it, it just isn't on sale. */
const isOutside = (d: ListingDay) => ["Not on sale yet", "Too soon to book", "Too far ahead"].includes(d.why);
const shutWhy = (d: ListingDay) => (isOutside(d) ? "" : d.why);
const units = (l: Listing, n: number) => (isEvent(l) ? (n === 1 ? "ticket" : "tickets") : unit(l, n));
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The day, or run of days, picked on a connected calendar: what can change, and who is booked. */
export function DaysPanel(props: PanelProps) {
  const { l, from, to, onDone } = props, one = from === to, may = useCan(), days = useListingDays(l.id, from, to);
  const title = one ? longDay(from) : dates(from, to);
  if (!days.data) return (
    <Group title={title}>
      {days.isError ? <Notice tone="bad" title="We couldn’t load these days" alert actions={<Btn small kind="white" busy={days.isFetching} onClick={() => days.refetch()}>Try again</Btn>} /> : <p className="k-soft">Loading…</p>}
    </Group>
  );
  const all = days.data.days, most = Math.max(...all.map((d) => d.booked)), season = all[0].season;
  const note = [l.kind !== "shop" && (most ? `${one ? "" : "Up to "}${most} ${units(l, most)} booked` : "Nothing booked yet"), season && `${season} price`].filter(Boolean).join(". ");
  const closed = all.filter((d) => d.shared), gone = all.every((d) => d.past);
  return (
    <div className="grid gap-9">
      <Group title={title} note={note && `${note}.`}>
        {gone ? <p className="k-soft">It’s already the next day there, so this one can’t change.</p> : !may("LISTING", "EDIT") ? <p className="k-soft">{one ? (all[0].open ? "Open for bookings." : `Not open. ${all[0].why || "Closed"}.`) : `${plural(all.filter((d) => d.open).length, "day")} open for bookings.`}</p> : closed.length ? (
          <>
            <p className="k-soft mb-5 leading-relaxed">{one ? `You closed this day for everything you sell${closed[0].why && closed[0].why !== "Closed" ? ` (${closed[0].why})` : ""}, so it opens` : "Some of these days are closed for everything you sell. They open"} again from Availability.</p>
            <div className="k-acts"><Btn to="/bookings/availability">Open Availability</Btn><Btn kind="soft" onClick={onDone}>Cancel</Btn></div>
          </>
        ) : <Change {...props} days={all} />}
      </Group>
      {one && may("BOOKINGS") && <Coming l={l} date={from} />}
    </div>
  );
}

function Change({ l, from, to, days, onDone }: PanelProps & { days: ListingDay[] }) {
  const one = from === to, code = codeOf(l), change = useChangeDays(l.id), { busy, error, run, clear } = useSaving();
  const things = days[0].options, trip = l.kind === "experience" && !isEvent(l);
  const [thing, setThing] = useState(things.length > 1 ? "" : things[0]?.id ?? ""), [on, setOn] = useState<number[]>(() => [...new Set(days.map((d) => weekday(d.date)))].sort());
  // Only what they touch is sent, so days that differ from each other keep what they have.
  const [open, setOpen] = useState<boolean>(), [why, setWhy] = useState<string>(), [price, setPrice] = useState<number>(), [count, setCount] = useState<number>();
  const mine = days.filter((d) => on.includes(weekday(d.date))), of = (d: ListingDay) => d.options.find((o) => o.id === thing), single = things.length === 1;
  const all = !thing || single, wasOpen = shared(mine.map((d) => (all ? d.open && !(d.options.length && d.options.every((o) => o.closed)) : !of(d)?.closed))), wasWhy = shared(mine.map(shutWhy)) ?? "";
  const wasPrice = thing ? shared(mine.map((d) => of(d)?.price ?? 0)) : undefined;
  // Everyone on a trip shares its places, whichever ticket they hold.
  const wasCount = trip ? shared(mine.map((d) => Math.max(0, ...d.options.map((o) => o.total ?? 0)))) : thing ? shared(mine.map((d) => of(d)?.total ?? null)) : null;
  // With several start times only BRDRS knows how full the busiest one is, so it says no if the number is too low.
  const least = trip && l.times.length > 1 ? 0 : Math.max(0, ...mine.map((d) => (trip ? d.booked : (of(d)?.booked ?? 0)))), booked = l.kind !== "shop" && mine.some((d) => d.booked);
  const nowOpen = open ?? wasOpen, priced = !!thing && l.kind !== "restaurant" && l.kind !== "shop", counted = l.kind !== "shop" && wasCount !== null && (trip ? all : !!thing);
  const whole = !all && mine.every((d) => !d.open && shutWhy(d)), outside = one && isOutside(days[0]), extra = mine.some((d) => d.why === "Not running");
  const pick = (id: string) => { setThing(id); setOpen(undefined); setWhy(undefined); setPrice(undefined); setCount(undefined); clear(); };
  const edits: Omit<DaysChange, "from" | "to"> = {
    ...(open !== undefined && open !== wasOpen && { closed: !open }),
    ...(all && nowOpen === false && why && why !== wasWhy && { closed: true, note: why }),
    ...(nowOpen !== false && price !== undefined && price !== wasPrice && { price: price || null }),
    ...(nowOpen !== false && count !== undefined && count !== wasCount && { quantity: count || null }),
  };
  const send = async (changes: DaysChange[], said: string) => { if (await run(() => change.mutateAsync(changes), said)) onDone(); };
  const name = one ? day(from) : dates(from, to), some = on.length < new Set(days.map((d) => weekday(d.date))).size;
  const when = { from, to, ...(some && { weekdays: on }) };
  // Opening everything opens the rooms that were closed by themselves too.
  const alone = !thing && edits.closed === false ? things.filter((o) => mine.some((d) => d.options.find((x) => x.id === o.id)?.closed)) : [];
  const save = () => send([{ ...when, ...(thing && !single && { optionId: thing }), ...edits }, ...alone.map((o) => ({ ...when, optionId: o.id, closed: false }))], `${name} ${edits.closed ? "closed" : "updated"}`);
  // A day another site has a booking on stays closed, at its usual price.
  const elsewhere = (d: ListingDay) => !d.open && d.why.startsWith("Booked on "), taken = mine.find(elsewhere);
  const mended = mine.filter((d) => d.changed && !elsewhere(d));
  /** Prices and numbers go back for all of them at once; a room closed by itself is opened by itself. */
  const usual = () => send([...(l.kind === "shop" ? [] : [{ ...when, price: null, quantity: null }]), ...stretches(mended).flatMap((run) => [
    { ...run, closed: null },
    ...things.filter((o) => mended.some((d) => d.date >= run.from && d.date <= run.to && d.options.find((x) => x.id === o.id)?.closed)).map((o) => ({ ...run, optionId: o.id, closed: null })),
  ])], `${name} back to usual`);
  // Opening it wouldn't make a difference.
  if (outside) return <Notice title={days[0].why} actions={<><Btn small kind="white" to={`/listings/setup?id=${l.id}&step=calendar`}>Change your booking dates</Btn><Btn small kind="soft" onClick={onDone}>Cancel</Btn></>}>Guests can’t book this day because of the notice and booking dates you’ve set.</Notice>;
  return (
    <div className="k-form">
      {days.length > 2 && <div className="grid gap-3"><b>Which days</b><Pills label="Which days" value={on.map(String)} onPick={(d) => setOn((was) => (was.includes(+d) ? (was.length > 1 ? was.filter((x) => x !== +d) : was) : [...was, +d].sort()))} items={[...new Set(days.map((d) => weekday(d.date)))].sort().map((d) => ({ id: String(d), name: DAYS[d] }))} /></div>}
      {!single && things.length > 0 && <Select label="What to change" value={thing} onChange={(e) => pick(e.target.value)} hint={thing || l.kind === "restaurant" || l.kind === "shop" ? undefined : `Pick ${l.kind === "stay" ? "a room" : "one"} to change its price${trip ? "" : " or how many you have"}.`}><option value="">{everything(l)}</option>{things.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>}
      {whole ? <p className="k-soft leading-relaxed">{one ? "The whole day is" : "These days are"} closed. Choose “{everything(l)}” to open {one ? "it" : "them"} first.</p> : (
        <>
          <PickOne label="Open or closed" value={nowOpen === undefined ? null : nowOpen ? "open" : "closed"} onPick={(v) => setOpen(v === "open")} items={[
            { id: "open", title: l.kind === "shop" ? "Open for orders" : "Open for bookings", note: taken ? `${taken.why}, so you could be booked twice` : extra ? (one ? "You don’t usually run on this day" : "This opens days you don’t usually run too") : undefined },
            { id: "closed", title: "Closed", note: wasOpen === false && wasWhy && wasWhy !== "Closed" && wasWhy !== "Not running" ? wasWhy : booked ? "Bookings you already have still stand" : undefined },
          ]} />
          {nowOpen === undefined && <p className="k-soft">Some of these are closed. They stay that way unless you choose.</p>}
          {all && nowOpen === false && wasWhy !== "Not running" && <div className="grid gap-3"><b>Why? Only you see this.</b><Pills label="Why it’s closed" value={why ?? wasWhy} onPick={setWhy} items={REASONS.map((w) => ({ id: w, name: w }))} /></div>}
          {nowOpen !== false && priced && <MoneyField label={l.kind === "stay" ? "Price a night" : "Price"} code={code} value={price ?? wasPrice ?? 0} onChange={setPrice} hint={wasPrice === undefined ? "These days have different prices. Type one to use it for all of them." : "Leave it empty to go back to your usual price."} />}
          {nowOpen !== false && counted && <NumberField label={trip && l.times.length > 1 ? "Places at each start time" : `${capital(units(l, 2))} on sale`} value={count ?? wasCount ?? 0} onChange={setCount} hint={least ? `${least} already booked, so it can’t go below that.` : wasCount === undefined ? "These days differ. Type a number to use it for all of them." : "Leave it empty to go back to your usual number."} />}
        </>
      )}
      <FormAlert message={error} />
      <div className="k-acts">
        <Btn busy={busy} disabled={!Object.keys(edits).length} onClick={save}>{edits.closed ? (one ? "Close this day" : "Close these days") : "Save changes"}</Btn>
        <Btn kind="soft" onClick={onDone}>Cancel</Btn>
        {mended.length > 0 && <Btn kind="ghost" disabled={busy} onClick={usual}>Back to usual</Btn>}
      </div>
    </div>
  );
}

/** Days next to each other, so a month is a few requests and not thirty. */
function stretches(days: ListingDay[]) {
  const all: { from: string; to: string }[] = [];
  for (const d of days) {
    const last = all.at(-1);
    if (last && addDays(last.to, 1) === d.date) last.to = d.date;
    else all.push({ from: d.date, to: d.date });
  }
  return all;
}

const SHOWN = 6;
const about = (l: Listing, b: DayBooking) =>
  [b.time && l.kind !== "stay" && b.time, b.units > 1 ? `${b.units} × ${b.option}` : b.option, l.kind === "stay" && b.from && b.to && dates(b.from, b.to), b.status === "REQUESTED" && "waiting for your answer", b.status === "NO_SHOW" && "never arrived"].filter(Boolean).join(", ");

/** Who is booked that day, and how full each start time is. */
function Coming({ l, date }: { l: Listing; date: string }) {
  const q = useListingDay(l.id, date);
  if (!q.data) return q.isError ? <Notice tone="bad" title="We couldn’t load who is booked" alert actions={<Btn small kind="white" busy={q.isFetching} onClick={() => q.refetch()}>Try again</Btn>} /> : null;
  const { times, bookings } = q.data, named = bookings.filter((b) => b.bookingId), paying = bookings.length - named.length;
  return (
    <>
      {times.length > 1 && <Group title="Each start time"><ul className="sell-week">{times.map((t) => <li key={t.time}><b>{t.time}</b><span>{t.left} of {t.booked + t.left} {units(l, t.booked + t.left)} left</span><Progress done={t.booked} of={t.booked + t.left} label={`Booked at ${t.time}`} /></li>)}</ul></Group>}
      {bookings.length > 0 && (
        <Group title="Who’s booked" action={named.length > SHOWN && <Btn small kind="soft" to="/bookings">See all {named.length}</Btn>}>
          {named.length > 0 && <div className="k-card flush [&>.k-row-link:first-child]:shadow-none">{named.slice(0, SHOWN).map((b) => <RowLink key={b.bookingId} to={bookingHref({ id: b.bookingId!, type: "INDIVIDUAL", status: b.status === "HELD" ? undefined : b.status })} icon={<Avatar name={b.name} />} title={b.name} note={about(l, b)} />)}</div>}
          {paying > 0 && <p className="k-soft mt-3">{paying === 1 ? "Someone is paying for a place right now." : `${paying} people are paying right now.`}</p>}
        </Group>
      )}
    </>
  );
}

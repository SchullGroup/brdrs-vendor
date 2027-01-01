"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LineChart } from "@/kit/charts";
import { Btn, Empty, Field, FormAlert, Lines, Notice, Page, PickOne, RowLink, Stats, Status } from "@/kit/kit";
import { useListingRows } from "@/lib/api/listings";
import { useCan } from "@/lib/api/me";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { kindName } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { addDays, dates, longDay, money, nightsBetween, plural, sign, TODAY, useParam, useShow } from "../lib";
import { photoSrc } from "../photos";
import { Confirm, Group, NumberField, Ready, Split } from "../ui";
import { BOOST_DAYS, PLACES, useBoosts, useBoostVerbs, useCodeFor, type Boost } from "./store";

const SAY: Record<Boost["state"], { name: string; tone: "good" | "warn" | "bad" | "info" | "plain" }> = { checking: { name: "Being checked", tone: "warn" }, approved: { name: "Approved", tone: "good" }, running: { name: "Running", tone: "good" }, paused: { name: "Paused", tone: "warn" }, ended: { name: "Finished", tone: "plain" }, stopped: { name: "Payment failed", tone: "bad" }, cancelled: { name: "Stopped", tone: "plain" }, declined: { name: "Not approved", tone: "bad" } };
/* The demo's. Connected, BRDRS sets the least a boost can cost a day in each currency. */
const LEAST: Record<string, number> = { NGN: 2000, GHS: 50, KES: 300, RWF: 3000, ZAR: 50, TTD: 20, JMD: 400, BBD: 10, XCD: 10, USD: 5, GBP: 5, EUR: 5, CAD: 5 };
const total = (b: Pick<Boost, "daily" | "from" | "to">) => b.daily * (nightsBetween(b.from, b.to) + 1);

export function BoostPage() {
  // A boost is paid for out of the payouts, so it takes someone who can change those.
  const pays = useCan()("PAYMENTS", "EDIT"), show = useShow(), { boosts: all, query } = useBoosts(), listings = useListings(), codeFor = useCodeFor(), list = show === "empty" ? [] : all;
  const cost = (b: Boost) => (LIVE ? `Up to ${formatMoney(total(b), b.code)}` : `${money(b.spent, codeFor(b.listing))} of ${money(total(b), codeFor(b.listing))} spent`);
  return (
    <Ready what="your boosts" area="LISTING" level="EDIT" query={query}>
      <Page title="Boost a listing" intro="Pay to be seen by more travellers. Boosted listings are always marked as sponsored." actions={list.length > 0 && pays && <Btn to="/grow/boost/new">New boost</Btn>}>
        {!list.length ? <Empty mood="travel" title="Get seen by more travellers" actions={<>{pays && <Btn to="/grow/boost/new">New boost</Btn>}<Btn kind="soft" to="/help/article?id=boost">How boosts work</Btn></>}>Pick a listing, choose where it appears and set the most you’ll spend. You can stop at any time.</Empty>
          : <div className="k-card flush sell-boosts">{list.map((b) => <RowLink key={b.id} to={`/grow/boost/results?id=${b.id}`} img={LIVE ? listings.find((l) => l.id === b.listing)?.photos[0]?.src : photoSrc(`pic:${b.pic}`)} title={b.name} note={`${b.where}, ${dates(b.from, b.to)}. ${cost(b)}`} end={<Status tone={SAY[b.state].tone}>{SAY[b.state].name}</Status>} />)}</div>}
      </Page>
    </Ready>
  );
}

export function NewBoostPage() {
  const router = useRouter(), [leaving, go] = useTransition(), rows = useListingRows(), { least: floor, query } = useBoosts(), { add } = useBoostVerbs(), { busy, error, run, clear } = useSaving(), live = useListings().filter((l) => l.status === "live"), [picked, setListing] = useState(""), listing = picked || (live[0]?.id ?? ""), [where, setWhere] = useState<(typeof PLACES)[number]["id"]>("search"), [set, setDaily] = useState<number | null>(null), [from, setFrom] = useState(addDays(TODAY, 1)), [to, setTo] = useState(addDays(TODAY, 14)), [ask, setAsk] = useState(false);
  const l = live.find((x) => x.id === listing), code = useCodeFor()(listing), least = LIVE ? floor?.[code] : (LEAST[code] ?? 5), daily = set ?? (least ?? 0) * 5, days = nightsBetween(from, to) + 1, low = least !== undefined && daily < least, bad = to < from, place = PLACES.find((p) => p.id === where)!;
  const save = async () => {
    if (await run(() => add({ listingId: listing, place: where, daily, from, to }, l ? titleOf(l) : "", l?.photos[0]?.src ?? ""), "Boost sent for checking")) { go(() => { setAsk(false); router.push("/grow/boost"); }); }
  };
  return (
    <Ready what="your boosts" area="PAYMENTS" level="EDIT" query={[rows, query]}>
      <Page back={{ to: "/grow/boost", label: "Boosts" }} title="New boost">
        {!live.length ? <Empty title="You need a live listing first" actions={<Btn to="/listings">Go to listings</Btn>}>Once a listing is live you can boost it.</Empty> : (
          <Split aside={least === undefined ? <Group title="The most you’ll pay"><Lines rows={[]} total={{ label: "In total", value: "Price to be confirmed" }} /></Group> : <Group title="The most you’ll pay"><Lines rows={[{ label: "Each day, up to", value: money(daily, code) }, { label: "For", value: bad ? "Check the dates" : plural(days, "day") }]} total={{ label: "In total, up to", value: bad ? "" : money(daily * days, code) }} />
            {/* TODO(copy): how boosts are charged and paid for. Connected, BRDRS doesn't charge for them yet. */}
            <p className="k-soft mt-4 leading-relaxed">{LIVE ? "You pay nothing now. We check every boost first and tell you here." : "We take this from your next payouts, never from your bank. You can pause or stop whenever you like and pay only for what ran."}</p></Group>}>
            <Group title="What to boost"><PickOne cols label="What to boost" value={listing} onPick={setListing} items={live.map((x) => ({ id: x.id, title: titleOf(x), note: kindName(x) }))} /></Group>
            <Group title="Where it appears"><PickOne label="Where it appears" value={where} onPick={setWhere} items={PLACES.map((p) => ({ id: p.id, title: p.name, note: p.note }))} /></Group>
            <Group title="Budget and dates"><div className="k-form">{least === undefined ? <Notice title={`Boosts in ${code} aren’t priced yet`}>You can’t boost this listing for now.</Notice> : <NumberField label={`Each day, up to (${sign(code)})`} value={daily} onChange={setDaily} error={low ? `Set at least ${money(least, code)} a day.` : undefined} />}<div className="k-two items-start"><Field label="Starts" type="date" min={TODAY} value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Ends" type="date" min={from} value={to} error={bad ? "End after it starts." : undefined} onChange={(e) => setTo(e.target.value)} /></div></div></Group>
            <div className="k-acts"><Btn disabled={least === undefined || low || bad || !l} onClick={() => { clear(); setAsk(true); }}>{LIVE ? "Review and send" : "Review and start"}</Btn><Btn kind="soft" to="/grow/boost">Cancel</Btn></div>
          </Split>
        )}
        <Confirm open={ask} onClose={() => setAsk(false)} title={LIVE ? "Send this boost?" : "Start this boost?"} action={LIVE ? "Send for checking" : "Start boost"} busy={busy || leaving} onConfirm={() => void save()}>{l && titleOf(l)}, {place.name.toLowerCase()}, {bad ? "" : dates(from, to)}. {LIVE ? `The most it can cost is ${money(daily * days, code)}. You pay nothing now: we check every boost before it runs.` : `You’ll pay up to ${money(daily * days, code)} from your next payouts. We check every boost before it runs.`}<FormAlert message={error} /></Confirm>
      </Page>
    </Ready>
  );
}

export function BoostResultsPage() {
  const id = useParam("id"), show = useShow(), { boosts, query } = useBoosts(), found = boosts.find((x) => x.id === id);
  if (!found) return <Ready what="this boost" area="LISTING" level="EDIT" query={query}><Page back={{ to: "/grow/boost", label: "Boosts" }} title="Boost"><Empty mood="lost" title="We can’t find that boost" actions={<Btn to="/grow/boost">See all boosts</Btn>}>It may belong to another of your businesses.</Empty></Page></Ready>;
  if (LIVE) return <Ready what="this boost" area="LISTING" level="EDIT"><Asked b={found} /></Ready>;
  return <Ready what="this boost" area="LISTING" level="EDIT"><Results b={show && show in SAY ? { ...found, state: show as Boost["state"] } : found} /></Ready>;
}
/** A boost on BRDRS: what was asked for and the answer. BRDRS doesn't count what it brings yet. */
function Asked({ b }: { b: Boost }) {
  const { move } = useBoostVerbs(), [stop, setStop] = useState(false), [busy, setBusy] = useState(false), checking = b.state === "checking", on = b.state === "running" || b.state === "approved", live = on || b.state === "paused";
  const end = async () => { setBusy(true); await tap(() => move(b.id, "stop"), checking ? "Boost cancelled" : "Boost stopped"); setStop(false); setBusy(false); };
  return (
    <Page back={{ to: "/grow/boost", label: "Boosts" }} title={b.name} intro={`${b.where}, ${dates(b.from, b.to)}.`} actions={<><Status tone={SAY[b.state].tone}>{SAY[b.state].name}</Status>{live && <Btn kind="soft" onClick={() => void (on ? tap(() => move(b.id, "pause"), "Boost paused") : tap(() => move(b.id, "resume"), "Boost running again"))}>{on ? "Pause" : "Resume"}</Btn>}{(live || checking) && <Btn kind="ghost" onClick={() => setStop(true)}>{checking ? "Cancel" : "Stop"}</Btn>}</>}>
      <Split aside={<Group title="The most you’ll pay"><Lines rows={[{ label: "Each day, up to", value: formatMoney(b.daily, b.code) }, { label: "For", value: plural(nightsBetween(b.from, b.to) + 1, "day") }]} total={{ label: "In total, up to", value: formatMoney(total(b), b.code) }} /></Group>}>
        {b.answer && <Group title="What BRDRS said"><blockquote className="sell-quote">{b.answer}</blockquote></Group>}
        {checking && <Notice tone="warn" title="We’re checking your boost">We’ll tell you here. You pay nothing while we check.</Notice>}
        {b.state === "declined" && <div className="k-acts"><Btn to={`/listings/manage?id=${b.listing}`}>Improve this listing</Btn><Btn kind="soft" to="/grow/boost/new">New boost</Btn></div>}
        {b.state === "approved" && <Notice tone="good" title={`It starts on ${longDay(b.from)}`} />}
        {(live || b.state === "ended") && <Notice title="We don’t count what a boost brings yet">Insights shows how many people looked at your listings and booked.</Notice>}
      </Split>
      <Confirm open={stop} onClose={() => setStop(false)} danger title={checking ? "Cancel this boost?" : "Stop this boost?"} action={checking ? "Cancel boost" : "Stop boost"} busy={busy} onConfirm={() => void end()}>You can’t start it again, but you can make a new one.</Confirm>
    </Page>
  );
}
function Results({ b }: { b: Boost }) {
  const { move } = useBoostVerbs(), chart = BOOST_DAYS[b.id], [stop, setStop] = useState(false), live = b.state === "running" || b.state === "paused", left = total(b) - b.spent, code = useCodeFor()(b.listing), cash = (n: number) => money(n, code);
  return (
    <Page back={{ to: "/grow/boost", label: "Boosts" }} title={b.name} intro={`${b.where}, ${dates(b.from, b.to)}.`} actions={<><Status tone={SAY[b.state].tone}>{SAY[b.state].name}</Status>{live && <Btn kind="soft" onClick={() => void (b.state === "running" ? tap(() => move(b.id, "pause"), "Boost paused") : tap(() => move(b.id, "resume"), "Boost running again"))}>{b.state === "running" ? "Pause" : "Resume"}</Btn>}{live && <Btn kind="ghost" onClick={() => setStop(true)}>Stop</Btn>}</>}>
      {b.state === "stopped" && <Notice tone="bad" title="We couldn’t take the last payment" actions={<Btn small kind="white" to="/payments/payout-settings">Check payout settings</Btn>}>There wasn’t enough in your payouts to cover it, so the boost has stopped. Your listing is still live.</Notice>}
      {b.state === "checking" ? <Empty mood="waiting" title="We’re checking your boost" actions={<Btn kind="soft" to="/grow/boost">Back to boosts</Btn>}>It starts on {longDay(b.from)} if everything looks right. You pay nothing until it runs.</Empty> : <>
        <Stats label="Results" items={[{ label: "Spent", value: cash(b.spent), note: live ? `${cash(left)} left` : `of ${cash(total(b))}` }, { label: "Opened your listing", value: b.views.toLocaleString("en-GB") }, { label: "Saved or messaged", value: b.visits.toLocaleString("en-GB") }, { label: "Bookings", value: String(b.bookings), note: `Worth ${cash(b.earned)}` }]} />
        <Split aside={
          <>
            {/* TODO(copy): how long after a click a booking still counts for the boost. */}
            <Group title="How it adds up" note="Bookings from people who opened your listing through this boost."><Lines rows={[{ label: "Cost of each booking", value: b.bookings ? cash(b.spent / b.bookings) : "No bookings yet" }, { label: "Bookings came to", value: cash(b.earned) }]} /></Group>
            <Group title="What next"><p className="k-soft leading-relaxed">Boosts bring people to the page. Photos, price and reviews make them book.</p><div className="k-acts mt-4"><Btn small kind="soft" to={`/listings/manage?id=${b.listing}`}>Improve this listing</Btn>{b.state === "ended" && <Btn small kind="soft" to="/grow/boost/new">Boost again</Btn>}</div></Group>
          </>
        }>
          {chart ? <Group title="People opening your listing" note="Counted once a day for each person."><LineChart label="People opening your listing each day" days={chart.days} series={[{ name: "From this boost", values: chart.paid }, { name: "Without it", values: chart.usual }]} /></Group>
            : <Notice title="Nothing to show yet">Daily numbers appear after the first full day.</Notice>}
        </Split>
      </>}
      <Confirm open={stop} onClose={() => setStop(false)} danger title="Stop this boost?" action="Stop boost" onConfirm={() => { void tap(() => move(b.id, "stop"), "Boost stopped"); setStop(false); }}>You keep the results and pay {cash(b.spent)} for what has run. You can’t restart it, but you can make a new one.</Confirm>
    </Page>
  );
}

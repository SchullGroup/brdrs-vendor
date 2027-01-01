"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Loaded, Pager } from "@/components/parts";
import { InTheWayNotice, useInTheWay } from "@/components/payments/in-the-way";
import { Btn, Empty, Lines, Loading, Notice, Page, Pills, SearchBox, Status, Table, Timeline, type Column } from "@/kit/kit";
import { cameBack, currencyName, useCases, useCurrencyChoice, useEarnings, useEarningsPage, useEarningsSummary, usePayouts, usePayoutSettings, type Currency, type Earning, type Earnings, type EarningsSummary, type EarningState, type PayoutSummary } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { addDays, dates, day, longDay, month, plural, TODAY, useParam, useShow, weekday } from "../lib";
import { Ready, Sheet } from "../ui";
import { STATES, sum } from "./data";
import { CameBack, FixPayout } from "@/components/payments/fix-payout";

const FILTERS = [{ id: "all", name: "Everything" }, { id: "HELD", name: "Held" }, { id: "SCHEDULED", name: "Scheduled" }, { id: "PAID", name: "Paid" }, { id: "DISPUTED", name: "Disputed" }] as const;
const PAGE = 12;
/** "Tunde", "Tunde and Chioma", "Tunde, Chioma and 3 more". */
const names = (items: Earning[]) => {
  const who = [...new Set(items.map((e) => e.guestName.split(" ")[0]))];
  return who.length > 3 ? `${who.slice(0, 2).join(", ")} and ${who.length - 2} more` : who.length > 1 ? `${who.slice(0, -1).join(", ")} and ${who.at(-1)}` : who[0];
};

/** When each booking's money arrives. */
export function EarningsPage() {
  const show = useShow(), earnings = useEarnings(!LIVE);
  if (LIVE) return <Ready what="your earnings" area="PAYMENTS"><LiveMoney /></Ready>;
  return <Ready what="your earnings" area="PAYMENTS"><Loaded query={earnings} what="your earnings">{(data) => <Money data={show === "empty" ? { ...data, earnings: [] } : data} />}</Loaded></Ready>;
}
const Nothing = () => <Page title="Earnings"><Empty mood="waiting" title="No earnings yet" actions={<Btn to="/listings">Check your listings</Btn>}>After your first booking you’ll see what’s held, what’s on its way and the date each payment is released.</Empty></Page>;
const intro = "We hold each payment until its release date, then send it with your next payout.", settings = <Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn>;

/** One thing leads: the money that reaches the bank next, or the next to be released when no payout is set. */
function Lead({ title, amount, action, facts, after, children }: { title: string; amount: string; action?: ReactNode; facts: { name: string; value: string; note: ReactNode; warn?: boolean }[]; after?: { note: string; rows: { on: string; who?: string; amount: string }[] }; children: ReactNode }) {
  return (
    <section className="k-card sell-next" aria-labelledby="sell-next">
      <div className="lead">
        <h2 id="sell-next">{title}</h2>
        <strong>{amount}</strong>
        <p>{children}</p>
        {action}
        {facts.length > 0 && <dl>{facts.map((f) => <div key={f.name} data-tone={f.warn ? "warn" : undefined}><dt>{f.name}</dt><dd>{f.value}<small>{f.note}</small></dd></div>)}</dl>}
      </div>
      {after && after.rows.length > 0 && <div className="after">
        <h2>After that</h2><p>{after.note}</p>
        <ol>{after.rows.slice(0, 5).map((c, i) => <li key={i}><span>{c.on ? day(c.on) : "Date not set"}</span><small>{c.who}</small><b>{c.amount}</b></li>)}</ol>
        {after.rows.length > 5 && <p>{plural(after.rows.length - 5, "more date", "more dates")} in the list below.</p>}
      </div>}
    </section>
  );
}

// On a phone these five fold into two lines: who and how much, then when and where it’s up to. See .sell-ledger.
const columns = (money: (n: number) => string): Column<Earning>[] => [
  { head: "Booking", cell: (e) => <><b>{e.guestName}</b><small>{e.bookingReference}. {e.what}</small></> }, { head: "Date", cell: (e) => day(e.date) }, { head: "Status", cell: (e) => <Status tone={STATES[e.state].tone}>{STATES[e.state].name}</Status> },
  { head: "Release date", cell: (e) => (e.state === "PAID" ? `Sent ${e.releaseDate ? day(e.releaseDate) : ""}` : e.state === "DISPUTED" ? "When it’s settled" : e.state === "FAILED" ? "When you fix it" : e.releaseDate ? <span><span className="due">{e.state === "HELD" ? "Released " : "Goes out "}</span>{longDay(e.releaseDate)}</span> : "Not set yet") }, { head: "You receive", end: true, cell: (e) => <b>{money(e.net)}</b> },
];

function Money({ data }: { data: Earnings }) {
  const asked = useParam("ref"), list = data.earnings, money = (n: number) => formatMoney(n, data.currency);
  const [which, setWhich] = useState<"all" | EarningState>("all"), [find, setFind] = useState(""), [page, setPage] = useState(1), [open, setOpen] = useState<Earning | null>(() => list.find((e) => e.bookingReference === asked) ?? null);
  const of = (s: EarningState) => list.filter((e) => e.state === s), failed = of("FAILED"), paid = of("PAID"), next = of("SCHEDULED");
  const rows = list.filter((e) => (which === "all" || e.state === which || (which === "SCHEDULED" && e.state === "FAILED")) && `${e.guestName} ${e.bookingReference} ${e.what}`.toLowerCase().includes(find.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), at = Math.min(page, pages);
  const lastRef = paid.map((e) => ({ ref: e.payoutReference, on: e.releaseDate ?? "" })).sort((a, b) => b.on.localeCompare(a.on))[0], last = paid.filter((e) => e.payoutReference === lastRef?.ref);
  const held = of("HELD"), disputed = of("DISPUTED"), byDate = (from: Earning[]) => [...new Set(from.map((e) => e.releaseDate ?? ""))].sort((a, b) => (a || "9").localeCompare(b || "9")).map((on) => ({ on, items: from.filter((e) => (e.releaseDate ?? "") === on) }));
  const lead = byDate(next)[0] ?? byDate(held)[0], after = byDate([...held, ...next].filter((e) => !lead?.items.includes(e)));
  if (!list.length) return <Nothing />;
  return (
    <Page title="Earnings" intro={intro} actions={settings}>
      {failed.length > 0 && <Notice tone="bad" title={`Payout ${failed[0].payoutReference} for ${money(sum(failed))} didn’t go through`} actions={<FixPayout small />}>Your bank said the account name doesn’t match. The money is safe with us and nothing is lost.</Notice>}
      <Lead title={next.length ? "Your next payout" : held.length ? "Next to be released" : "Nothing on its way yet"} amount={money(lead ? sum(lead.items) : 0)} action={next.length > 0 && <Btn small to="/payments/payouts">See this payout</Btn>} facts={[
        ...(last.length ? [{ name: "Last payout", value: money(sum(last)), note: day(lastRef.on) }] : []),
        ...(disputed.length ? [{ name: "On hold for a dispute", value: money(sum(disputed)), note: <Link href="/payments/disputes">{plural(disputed.length, "booking")}</Link>, warn: true }] : []),
      ]} after={{ note: `${money(sum(after.flatMap((c) => c.items)))} held from ${plural(after.reduce((n, c) => n + c.items.length, 0), "booking")}`, rows: after.map((c) => ({ on: c.on, who: names(c.items), amount: money(sum(c.items)) })) }}>
        {!lead ? "New bookings show up here as soon as a guest pays." : next.length ? `${lead.on ? `Goes to your bank on ${day(lead.on)}` : "Goes to your bank soon"}, from ${names(lead.items)}.` : `${lead.on ? `Released on ${day(lead.on)}` : "Released after the visit"}, then sent with your next payout. From ${names(lead.items)}.`}
      </Lead>
      <section className="k-form sell-ledger" aria-labelledby="sell-ledger">
        <h2 id="sell-ledger" className="k-h2">Every booking</h2>
        <div className="k-bar sell-quiet"><Pills label="Show" value={which} onPick={(w) => { setWhich(w); setPage(1); }} items={FILTERS} /><SearchBox label="Find a booking" value={find} onChange={(f) => { setFind(f); setPage(1); }} /></div>
        <div className="k-card flush"><Table label="Earnings by booking" rows={rows.slice((at - 1) * PAGE, at * PAGE)} keyOf={(e) => e.bookingId} onOpen={setOpen} empty={<Empty title="No bookings match" actions={<Btn kind="soft" onClick={() => { setWhich("all"); setFind(""); }}>Show everything</Btn>}>Try another name or booking number.</Empty>} columns={columns(money)} /></div>
        <Pager label="Earnings pages" page={at} totalPages={pages} onPage={setPage} />
        <p className="k-soft text-sm">The last 30 days and everything to come. For older bookings, see your statements. {data.feeNote}</p>
      </section>
      <OneEarning e={open} feeNote={data.feeNote} money={money} onClose={() => setOpen(null)} />
    </Page>
  );
}

/** The same page on BRDRS's own figures. It says what each currency is owed and when, so nothing is added up here. */
function LiveMoney() {
  const { currency, codes, pick } = useCurrencyChoice(), account = usePayoutSettings();
  // Eleven whole months and this one: the most the backend adds up at once is a year.
  const summary = useEarningsSummary({ from: `${addDays(`${TODAY.slice(0, 8)}01`, -330).slice(0, 8)}01`, to: TODAY, by: "month" });
  const payouts = usePayouts(1, 20, !!currency, currency), going = useEarningsPage({ currency, state: "SCHEDULED", page: 1, limit: 100 });
  const waiting = summary.isPlaceholderData || going.isPlaceholderData || payouts.isPlaceholderData, earned = codes.filter((code) => summary.data?.currencies.some((c) => c.currency === code));
  return (
    <Ready what="your earnings" area="PAYMENTS" query={[summary, account, going]}>
      {!currency || !summary.data || !going.data ? <Loading>Loading your earnings…</Loading> : !summary.data.currencies.length ? <Nothing /> : (
        <Page title="Earnings" intro={intro} actions={settings}>
          {cameBack(payouts.data) && <CameBack payout={cameBack(payouts.data)!} />}
          <InTheWayNotice currency={currency} />
          {earned.length > 1 && <Pills label="Currency" value={currency} onPick={pick} items={earned.map((id) => ({ id, name: currencyName[id] }))} />}
          <div className={`grid gap-9 ${waiting ? "opacity-60" : ""}`}>
            <LiveLead c={summary.data.currencies.find((c) => c.currency === currency)} currency={currency} going={going.data.earnings} last={payouts.data?.summary.lastCompleted} sent={payouts.data?.summary.processing} pending={payouts.data?.summary.pending} />
            <Totals currency={currency} months={summary.data} />
            <Ledger key={currency} currency={currency} />
          </div>
        </Page>
      )}
    </Ready>
  );
}

const pence = (n: number) => Math.round(n * 100) / 100;
function LiveLead({ c, currency, going: listed, last, sent, pending }: { c?: EarningsSummary["currencies"][number]; currency: Currency; going: Earning[]; last?: PayoutSummary | null; sent?: PayoutSummary | null; pending?: PayoutSummary | null }) {
  const inTheWay = useInTheWay(currency), money = (n: number) => formatMoney(n, currency);
  if (!c) return <Lead title="Nothing on its way yet" amount={money(0)} facts={[]}>New bookings show up here as soon as a guest pays.</Lead>;
  // A payout we've stopped has no day.
  const going = listed.filter((e) => e.releaseDate);
  // One that has been sent leads, and its amount is settled. Otherwise it's the first to go.
  const inside = going.filter((e) => sent && e.payoutReference === sent.reference), away = inside.length > 0, block = away ? null : inTheWay;
  const on = (away ? inside : going).map((e) => e.releaseDate ?? "").sort()[0] ?? "", first = away ? inside : going.filter((e) => (e.releaseDate ?? "") === on), next = away ? sent!.amount : c.coming.find((d) => d.state === "SCHEDULED" && d.on === on)?.amount ?? 0;
  const coming = c.coming.map((d) => (d.state === "SCHEDULED" && d.on === on ? { ...d, amount: pence(d.amount - next) } : d)).filter((d) => d.amount > 0), lead = going.length ? null : coming[0];
  return (
    <Lead title={going.length ? (away ? "On its way" : block ? "Ready to be sent" : "Your next payout") : lead ? "Next to be released" : c.held ? "Held for now" : "Nothing on its way yet"} amount={money(going.length ? next : (lead?.amount ?? c.held))} action={going.some((e) => e.payoutReference) && <Btn small to="/payments/payouts">See this payout</Btn>} facts={[
      ...(last ? [{ name: "Last payout", value: money(last.amount), note: last.completedAt ? day(last.completedAt) : "" }] : []),
      ...(pending?.held ? [{ name: "On hold with us", value: money(pending.amount), note: "while we check it", warn: true }] : []),
      ...(c.disputed ? [{ name: "On hold for a dispute", value: money(c.disputed), note: <Link href="/payments/disputes">See disputes</Link>, warn: true }] : []),
      ...(c.takenOff ? [{ name: "Taken off for refunds", value: money(c.takenOff), note: "given after you were paid" }] : []),
    ]} after={{ note: "By the day each booking’s money is released.", rows: (lead ? coming.slice(1) : coming).map((d) => ({ on: d.on, amount: money(d.amount) })) }}>
      {going.length ? (block ? `From ${names(first)}. ${block.then}` : `${away ? "Sent to your bank" : on >= TODAY ? `Goes to your bank on ${day(on)}` : "Goes to your bank soon"}, from ${names(first)}.`)
        : lead ? `Released on ${day(lead.on)}, then sent with your next payout.`
        : c.held ? (block ? `${block.then} Money for visits still to come waits until they’re over.` : "Released after the visit, then sent with your next payout.") : "New bookings show up here as soon as a guest pays."}
    </Lead>
  );
}

const BY = [{ id: "month", name: "By month" }, { id: "week", name: "By week" }, { id: "listing", name: "By listing" }] as const;
/** What was earned, a month, a week or a listing at a time. */
function Totals({ currency, months }: { currency: Currency; months: EarningsSummary }) {
  const [by, setBy] = useState<(typeof BY)[number]["id"]>("month"), money = (n: number) => formatMoney(n, currency), weeks = useEarningsSummary({ from: addDays(TODAY, -weekday(TODAY) - 77), to: TODAY, by: "week" }, by === "week");
  const c = (by === "week" ? weeks.data : months)?.currencies.find((x) => x.currency === currency);
  const rows = !c ? [] : by === "listing" ? c.listings.map((l) => ({ ...l, name: l.title })) : c.periods.map((p) => ({ ...p, name: by === "week" ? dates(p.key, addDays(p.key, 6)) : month(`${p.key}-01`) })).reverse();
  return (
    <section className="k-form" aria-labelledby="sell-earned">
      <h2 id="sell-earned" className="k-h2">What you’ve earned</h2>
      <div className="k-bar sell-quiet"><Pills label="Add up" value={by} onPick={setBy} items={BY} /></div>
      {by === "week" && !weeks.data ? <Loaded query={weeks} what="your weeks">{() => null}</Loaded>
        : <div className="k-card flush"><Table label={`Earnings ${BY.find((b) => b.id === by)!.name.toLowerCase()}`} rows={c && rows.length > 1 ? [...rows, { ...c.total, key: "total", name: "Together" }] : rows} keyOf={(x) => x.key} empty={<p className="k-soft p-6">No guest paid in the last 12 weeks.</p>} columns={[
          { head: by === "listing" ? "Listing" : by === "week" ? "Week" : "Month", cell: (x) => <><b>{x.name}</b><small>{plural(x.bookings, "booking")}</small></> }, { head: "Guests paid", end: true, cell: (x) => money(x.guestsPaid) }, { head: "Refunded", end: true, cell: (x) => (x.refunded ? money(-x.refunded) : "None") }, { head: "BRDRS fee", end: true, cell: (x) => money(-x.fee) },
          { head: "Yours", end: true, cell: (x) => <span><b>{money(x.yours)}</b>{x.held > 0 && <small>{money(x.held)} on hold</small>}</span> },
        ]} /></div>}
      <p className="k-soft text-sm">The last {by === "week" ? "12 weeks" : "12 months"}, by the day guests paid. “Yours” is after fees, refunds and anything on hold for a dispute.</p>
    </section>
  );
}

function Ledger({ currency }: { currency: Currency }) {
  const [which, setWhich] = useState<"all" | EarningState>("all"), [find, setFind] = useState(""), [search, setSearch] = useState(""), [page, setPage] = useState(1), [open, setOpen] = useState<Earning | null>(null), money = (n: number) => formatMoney(n, currency);
  // Once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(find.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [find]);
  const list = useEarningsPage({ currency, state: which === "all" ? undefined : which, search: search || undefined, page, limit: PAGE });
  return (
    <section className="k-form sell-ledger" aria-labelledby="sell-ledger">
      <h2 id="sell-ledger" className="k-h2">Every booking</h2>
      <div className="k-bar sell-quiet"><Pills label="Show" value={which} onPick={(w) => { setWhich(w); setPage(1); }} items={[...FILTERS, { id: "FAILED" as const, name: "Came back" }]} /><SearchBox label="Find a booking" value={find} onChange={setFind} /></div>
      <Loaded query={list} what="your bookings">{(data) => <>
        <div className={`k-card flush ${list.isPlaceholderData ? "opacity-60" : ""}`}><Table label="Earnings by booking" rows={data.earnings} keyOf={(e) => e.bookingId} onOpen={setOpen} empty={<Empty title="No bookings here" actions={<Btn kind="soft" onClick={() => { setWhich("all"); setFind(""); }}>Show everything</Btn>}>{search ? `Nothing matches “${search}”${which === "all" ? "" : " at this stage"}.` : "None of your bookings are at this stage."}</Empty>} columns={columns(money)} /></div>
        <Pager label="Earnings pages" page={page} totalPages={data.pagination.totalPages} onPage={setPage} />
        <p className="k-soft text-sm">{data.feeNote}</p>
        <OneEarning e={open} feeNote={data.feeNote} money={money} onClose={() => setOpen(null)} />
      </>}</Loaded>
    </section>
  );
}

/** One booking's money, from the guest paying to it reaching the bank. */
function OneEarning({ e, feeNote, money, onClose }: { e: Earning | null; feeNote: string; money: (n: number) => string; onClose: () => void }) {
  const dispute = useCases({ filter: "open", kind: LIVE ? "DISPUTE" : undefined, page: 1, limit: 50 }, e?.state === "DISPUTED").data?.cases.find((c) => c.kind === "DISPUTE" && c.bookingReference === e?.bookingReference);
  return (
    <Sheet side open={!!e} onClose={onClose} title={e?.guestName ?? ""} actions={e && <>{e.state === "FAILED" ? <FixPayout kind="fill" /> : e.state === "DISPUTED" ? <Btn to={dispute ? `/payments/dispute?id=${dispute.id}` : "/payments/disputes"}>See the dispute</Btn> : <Btn to={`/bookings/details?id=${e.bookingId}`}>View booking</Btn>}<Btn kind="soft" onClick={onClose}>Close</Btn></>}>
      {e && <div className="k-form gap-8">
        <p className="k-soft">{e.what}, {longDay(e.date)}. Booking {e.bookingReference}.</p>
        <div><Lines rows={[{ label: "Guest paid for your booking", value: money(e.gross) }, { label: "BRDRS fee", value: money(-e.fee) }, ...(e.refunded ? [{ label: "Refunded to the guest", value: money(-e.refunded) }] : [])]} total={{ label: "You receive", value: money(e.net) }} /><p className="k-soft mt-3 text-sm">{feeNote}</p></div>
        <Timeline items={{
          // TODO(copy): when BRDRS releases money, for each kind of booking.
          HELD: [{ title: "Guest paid", state: "done" as const }, { title: e.releaseDate ? `Held until ${longDay(e.releaseDate)}` : "Held for now", note: "Released after the visit, once we know it went ahead.", state: "now" as const }, { title: "Added to a payout" }, { title: "In your account" }],
          SCHEDULED: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: LIVE && !e.payoutReference ? "Waiting for your next payout" : `In payout ${e.payoutReference ?? ""}`, note: e.releaseDate ? `Goes out ${longDay(e.releaseDate)}` : undefined, state: "now" as const }, { title: "In your account", note: "Your bank decides how long this takes." }],
          PAID: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Sent in payout ${e.payoutReference ?? ""}`, note: e.releaseDate ? longDay(e.releaseDate) : undefined, state: "done" as const }],
          FAILED: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Payout ${e.payoutReference ?? ""} came back`, note: LIVE ? "Check the account it goes to and we’ll send it again." : "The account name didn’t match. Fix it and we’ll send it again.", state: "now" as const }],
          DISPUTED: [{ title: "Guest paid", state: "done" as const }, { title: "Guest opened a dispute", note: "We keep this payment to one side until it’s settled.", state: "now" as const }, { title: "Released, or returned to the guest" }],
        }[e.state]} />
      </div>}
    </Sheet>
  );
}

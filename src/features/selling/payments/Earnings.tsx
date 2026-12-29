"use client";
import Link from "next/link";
import { useState } from "react";
import { Loaded, Pager } from "@/components/parts";
import { Btn, Empty, Lines, Notice, Page, Pills, SearchBox, Status, Table, Timeline } from "@/kit/kit";
import { useCases, useEarnings, type Earning, type Earnings, type EarningState } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { day, longDay, plural, useParam, useShow } from "../lib";
import { Ready, Sheet } from "../ui";
import { STATES, sum } from "./data";
import { FixPayout } from "@/components/payments/fix-payout";

const FILTERS = [{ id: "all", name: "Everything" }, { id: "HELD", name: "Held" }, { id: "SCHEDULED", name: "Scheduled" }, { id: "PAID", name: "Paid" }, { id: "DISPUTED", name: "Disputed" }] as const;
const PAGE = 12;
/** "Tunde", "Tunde and Chioma", "Tunde, Chioma and 3 more". */
const names = (items: Earning[]) => {
  const who = items.map((e) => e.guestName.split(" ")[0]);
  return who.length > 3 ? `${who.slice(0, 2).join(", ")} and ${who.length - 2} more` : who.length > 1 ? `${who.slice(0, -1).join(", ")} and ${who.at(-1)}` : who[0];
};

/** When each booking's money arrives. */
export function EarningsPage() {
  const show = useShow(), earnings = useEarnings();
  return <Ready what="your earnings" area="PAYMENTS"><Loaded query={earnings} what="your earnings">{(data) => <Money data={show === "empty" ? { ...data, earnings: [] } : data} />}</Loaded></Ready>;
}
function Money({ data }: { data: Earnings }) {
  const asked = useParam("ref"), list = data.earnings, money = (n: number) => formatMoney(n, data.currency);
  const [which, setWhich] = useState<"all" | EarningState>("all"), [find, setFind] = useState(""), [page, setPage] = useState(1), [open, setOpen] = useState<Earning | null>(() => list.find((e) => e.bookingReference === asked) ?? null);
  const dispute = useCases({ filter: "open", page: 1, limit: 50 }).data?.cases.find((c) => c.kind === "DISPUTE" && c.bookingReference === open?.bookingReference);
  const of = (s: EarningState) => list.filter((e) => e.state === s), failed = of("FAILED"), paid = of("PAID"), next = of("SCHEDULED");
  const rows = list.filter((e) => (which === "all" || e.state === which || (which === "SCHEDULED" && e.state === "FAILED")) && `${e.guestName} ${e.bookingReference} ${e.what}`.toLowerCase().includes(find.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), at = Math.min(page, pages);
  const lastRef = paid.map((e) => ({ ref: e.payoutReference, on: e.releaseDate ?? "" })).sort((a, b) => b.on.localeCompare(a.on))[0], last = paid.filter((e) => e.payoutReference === lastRef?.ref);
  // One thing leads: the money that reaches the bank next, or the next to be released when no payout is set.
  const held = of("HELD"), disputed = of("DISPUTED"), byDate = (from: Earning[]) => [...new Set(from.map((e) => e.releaseDate ?? ""))].sort((a, b) => (a || "9").localeCompare(b || "9")).map((on) => ({ on, items: from.filter((e) => (e.releaseDate ?? "") === on) }));
  const lead = byDate(next)[0] ?? byDate(held)[0], after = byDate([...held, ...next].filter((e) => !lead?.items.includes(e)));
  if (!list.length) return <Page title="Earnings"><Empty mood="waiting" title="No earnings yet" actions={<Btn to="/listings">Check your listings</Btn>}>After your first booking you’ll see what’s held, what’s on its way and the date each payment is released.</Empty></Page>;
  return (
    <Page title="Earnings" intro="We hold each payment until its release date, then send it with your next payout." actions={<Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn>}>
      {failed.length > 0 && <Notice tone="bad" title={`Payout ${failed[0].payoutReference} for ${money(sum(failed))} didn’t go through`} actions={<FixPayout small />}>Your bank said the account name doesn’t match. The money is safe with us and nothing is lost.</Notice>}
      <section className="k-card sell-next" aria-labelledby="sell-next">
        <div className="lead">
          <h2 id="sell-next">{next.length ? "Your next payout" : held.length ? "Next to be released" : "Nothing on its way yet"}</h2>
          <strong>{money(lead ? sum(lead.items) : 0)}</strong>
          <p>{!lead ? "New bookings show up here as soon as a guest pays." : next.length ? `${lead.on ? `Goes to your bank on ${day(lead.on)}` : "Goes to your bank soon"}, from ${names(lead.items)}.` : `${lead.on ? `Released on ${day(lead.on)}` : "Released after the visit"}, then sent with your next payout. From ${names(lead.items)}.`}</p>
          {next.length > 0 && <Btn small to="/payments/payouts">See this payout</Btn>}
          {(last.length > 0 || disputed.length > 0) && <dl>
            {last.length > 0 && <div><dt>Last payout</dt><dd>{money(sum(last))}<small>{day(lastRef.on)}</small></dd></div>}
            {disputed.length > 0 && <div data-tone="warn"><dt>On hold for a dispute</dt><dd>{money(sum(disputed))}<small><Link href="/payments/disputes">{plural(disputed.length, "booking")}</Link></small></dd></div>}
          </dl>}
        </div>
        {after.length > 0 && <div className="after">
          <h2>After that</h2><p>{money(sum(after.flatMap((c) => c.items)))} held from {plural(after.reduce((n, c) => n + c.items.length, 0), "booking")}</p>
          <ol>{after.slice(0, 5).map((c) => <li key={c.on}><span>{c.on ? day(c.on) : "Date not set"}</span><small>{names(c.items)}</small><b>{money(sum(c.items))}</b></li>)}</ol>
          {after.length > 5 && <p>{plural(after.length - 5, "more date", "more dates")} in the list below.</p>}
        </div>}
      </section>
      <section className="k-form sell-ledger" aria-labelledby="sell-ledger">
        <h2 id="sell-ledger" className="k-h2">Every booking</h2>
        <div className="k-bar sell-quiet"><Pills label="Show" value={which} onPick={(w) => { setWhich(w); setPage(1); }} items={FILTERS} /><SearchBox label="Find a booking" value={find} onChange={(f) => { setFind(f); setPage(1); }} /></div>
        <div className="k-card flush"><Table label="Earnings by booking" rows={rows.slice((at - 1) * PAGE, at * PAGE)} keyOf={(e) => e.bookingId} onOpen={setOpen} empty={<Empty title="No bookings match" actions={<Btn kind="soft" onClick={() => { setWhich("all"); setFind(""); }}>Show everything</Btn>}>Try another name or booking number.</Empty>} columns={[
          // On a phone these five fold into two lines: who and how much, then when and where it’s up to. See .sell-ledger.
          { head: "Booking", cell: (e) => <><b>{e.guestName}</b><small>{e.bookingReference}. {e.what}</small></> }, { head: "Date", cell: (e) => day(e.date) }, { head: "Status", cell: (e) => <Status tone={STATES[e.state].tone}>{STATES[e.state].name}</Status> },
          { head: "Release date", cell: (e) => (e.state === "PAID" ? `Sent ${e.releaseDate ? day(e.releaseDate) : ""}` : e.state === "DISPUTED" ? "When it’s settled" : e.state === "FAILED" ? "When you fix it" : e.releaseDate ? <span><span className="due">{e.state === "HELD" ? "Released " : "Goes out "}</span>{longDay(e.releaseDate)}</span> : "Not set yet") }, { head: "You receive", end: true, cell: (e) => <b>{money(e.net)}</b> },
        ]} /></div>
        <Pager label="Earnings pages" page={at} totalPages={pages} onPage={setPage} />
        <p className="k-soft text-sm">The last 30 days and everything to come. For older bookings, see your statements. {data.feeNote}</p>
      </section>
      <Sheet side open={!!open} onClose={() => setOpen(null)} title={open?.guestName ?? ""} actions={open && <>{open.state === "FAILED" ? <FixPayout kind="fill" /> : open.state === "DISPUTED" ? <Btn to={dispute ? `/payments/dispute?id=${dispute.id}` : "/payments/disputes"}>See the dispute</Btn> : <Btn to={`/bookings/details?id=${open.bookingId}`}>View booking</Btn>}<Btn kind="soft" onClick={() => setOpen(null)}>Close</Btn></>}>
        {open && <div className="k-form gap-8">
          <p className="k-soft">{open.what}, {longDay(open.date)}. Booking {open.bookingReference}.</p>
          <div><Lines rows={[{ label: "Guest paid for your booking", value: money(open.gross) }, { label: "BRDRS fee", value: money(-open.fee) }, ...(open.refunded ? [{ label: "Refunded to the guest", value: money(-open.refunded) }] : [])]} total={{ label: "You receive", value: money(open.net) }} /><p className="k-soft mt-3 text-sm">{data.feeNote}</p></div>
          <Timeline items={{
            // TODO(copy): when BRDRS releases money, for each kind of booking.
            HELD: [{ title: "Guest paid", state: "done" as const }, { title: open.releaseDate ? `Held until ${longDay(open.releaseDate)}` : "Held for now", note: "Released after the visit, once we know it went ahead.", state: "now" as const }, { title: "Added to a payout" }, { title: "In your account" }],
            SCHEDULED: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `In payout ${open.payoutReference ?? ""}`, note: open.releaseDate ? `Goes out ${longDay(open.releaseDate)}` : undefined, state: "now" as const }, { title: "In your account", note: "Your bank decides how long this takes." }],
            PAID: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Sent in payout ${open.payoutReference ?? ""}`, note: open.releaseDate ? longDay(open.releaseDate) : undefined, state: "done" as const }],
            FAILED: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Payout ${open.payoutReference ?? ""} came back`, note: "The account name didn’t match. Fix it and we’ll send it again.", state: "now" as const }],
            DISPUTED: [{ title: "Guest paid", state: "done" as const }, { title: "Guest opened a dispute", note: "We keep this payment to one side until it’s settled.", state: "now" as const }, { title: "Released, or returned to the guest" }],
          }[open.state]} />
        </div>}
      </Sheet>
    </Page>
  );
}

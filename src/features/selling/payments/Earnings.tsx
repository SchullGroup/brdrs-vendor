"use client";
import { useState } from "react";
import { Btn, Empty, Lines, Notice, Page, Pills, SearchBox, Stats, Status, Table, Timeline } from "@/kit/kit";
import { day, longDay, money, plural, useParam, useShow } from "../lib";
import { Group, Ready, Sheet } from "../ui";
import { EARNINGS, FEE_NOTE, STATES, sum, useFixed, yours, type Earning, type EarningState } from "./data";

const FILTERS = [{ id: "all", name: "Everything" }, { id: "held", name: "Held" }, { id: "scheduled", name: "Scheduled" }, { id: "paid", name: "Paid" }, { id: "disputed", name: "Disputed" }] as const;

/** When each booking's money arrives. */
export function EarningsPage() {
  const show = useShow(), asked = useParam("ref"), fixed = useFixed();
  const list = show === "empty" ? [] : EARNINGS.map((e) => (e.state === "failed" && fixed ? { ...e, state: "scheduled" as const, release: "2026-12-31", payout: "PO-1033" } : e));
  const [which, setWhich] = useState<"all" | EarningState>("all"), [find, setFind] = useState(""), [open, setOpen] = useState<Earning | null>(() => list.find((e) => e.ref === asked) ?? null);
  const of = (s: EarningState) => list.filter((e) => e.state === s), failed = of("failed");
  const rows = list.filter((e) => (which === "all" || e.state === which || (which === "scheduled" && e.state === "failed")) && `${e.guest} ${e.ref} ${e.what}`.toLowerCase().includes(find.trim().toLowerCase()));
  const coming = [...new Set([...of("held"), ...of("scheduled")].map((e) => e.release))].sort().map((on) => ({ on, items: list.filter((e) => e.release === on && (e.state === "held" || e.state === "scheduled")) }));
  if (!list.length) return <Page title="Earnings"><Empty mood="waiting" title="No earnings yet" actions={<Btn to="/listings">Check your listings</Btn>}>After your first booking you’ll see what’s held, what’s on its way and the date each payment is released.</Empty></Page>;
  return (
    <Ready what="your earnings" area="PAYMENTS">
      <Page title="Earnings" intro="We hold each payment until its release date, then send it with your next payout." actions={<><Btn kind="soft" to="/payments/statements">Statements</Btn><Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn></>}>
        {failed.length > 0 && <Notice tone="bad" title={`Payout PO-1032 for ${money(sum(failed))} didn’t go through`} actions={<Btn small kind="white" to="/payments/fix">Fix payout details</Btn>}>Your bank said the account name doesn’t match. The money is safe with us and nothing is lost.</Notice>}
        <Stats label="Your money" items={[{ label: "Held", value: money(sum(of("held"))), note: plural(of("held").length, "booking") }, { label: "Scheduled", value: money(sum(of("scheduled"))), note: of("scheduled")[0] ? `Goes out ${day(of("scheduled")[0].release)}` : undefined }, { label: "Last payout", value: money(sum(of("paid"))), note: "PO-1031, Thu 17 Dec" }, ...(of("disputed").length ? [{ label: "On hold for a dispute", value: money(sum(of("disputed"))), note: plural(of("disputed").length, "booking"), tone: "warn" as const }] : [])]} />
        <Group title="What’s coming and when">
          <ol className="sell-coming">{coming.map((c) => <li key={c.on}><b>{day(c.on)}</b><strong>{money(sum(c.items))}</strong><span>{c.items.map((e) => e.guest.split(" ")[0]).join(", ")}</span></li>)}</ol>
        </Group>
        <div className="k-form">
          <div className="k-bar"><Pills label="Show" value={which} onPick={setWhich} items={FILTERS} /><SearchBox label="Find a booking" value={find} onChange={setFind} /></div>
          <div className="k-card flush"><Table label="Earnings by booking" rows={rows} keyOf={(e) => e.ref} onOpen={setOpen} empty={<Empty title="No bookings match" actions={<Btn kind="soft" onClick={() => { setWhich("all"); setFind(""); }}>Show everything</Btn>}>Try another name or booking number.</Empty>} columns={[
            { head: "Booking", cell: (e) => <><b>{e.guest}</b><small>{e.ref}. {e.what}</small></> }, { head: "Date", cell: (e) => day(e.on) }, { head: "Status", cell: (e) => <Status tone={STATES[e.state].tone}>{STATES[e.state].name}</Status> },
            { head: "Release date", cell: (e) => (e.state === "paid" ? `Sent ${day(e.release)}` : e.state === "disputed" ? "When it’s settled" : e.state === "failed" ? "When you fix it" : longDay(e.release)) }, { head: "You receive", end: true, cell: (e) => <b>{money(yours(e))}</b> },
          ]} /></div>
          <p className="k-soft text-sm">{FEE_NOTE}</p>
        </div>
        <Sheet side open={!!open} onClose={() => setOpen(null)} title={open?.guest ?? ""} actions={open && <>{open.state === "failed" ? <Btn to="/payments/fix">Fix payout details</Btn> : open.state === "disputed" ? <Btn to="/payments/dispute?id=DS-0031">See the dispute</Btn> : <Btn to={`/messages?with=${open.ref}`}>Message {open.guest.split(" ")[0]}</Btn>}<Btn kind="soft" onClick={() => setOpen(null)}>Close</Btn></>}>
          {open && <div className="k-form gap-8">
            <p className="k-soft">{open.what}, {longDay(open.on)}. Booking {open.ref}.</p>
            <div><Lines rows={[{ label: "Guest paid for your booking", value: money(open.total) }, { label: "BRDRS fee", value: money(-open.fee) }, ...(open.back ? [{ label: "Refunded to the guest", value: money(-open.back) }] : [])]} total={{ label: "You receive", value: money(yours(open)) }} /><p className="k-soft mt-3 text-sm">{FEE_NOTE}</p></div>
            <Timeline items={{
              // TODO(copy): when BRDRS releases money, for each kind of booking.
              held: [{ title: "Guest paid", state: "done" as const }, { title: `Held until ${longDay(open.release)}`, note: "Released after the visit, once we know it went ahead.", state: "now" as const }, { title: "Added to a payout" }, { title: "In your account" }],
              scheduled: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `In payout ${open.payout}`, note: `Goes out ${longDay(open.release)}`, state: "now" as const }, { title: "In your account", note: "Your bank decides how long this takes." }],
              paid: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Sent in payout ${open.payout}`, note: longDay(open.release), state: "done" as const }],
              failed: [{ title: "Guest paid", state: "done" as const }, { title: "Released", state: "done" as const }, { title: `Payout ${open.payout} came back`, note: "The account name didn’t match. Fix it and we’ll send it again.", state: "now" as const }],
              disputed: [{ title: "Guest paid", state: "done" as const }, { title: "Guest opened a dispute", note: "We keep this payment to one side until it’s settled.", state: "now" as const }, { title: "Released, or returned to the guest" }],
            }[open.state]} />
          </div>}
        </Sheet>
      </Page>
    </Ready>
  );
}

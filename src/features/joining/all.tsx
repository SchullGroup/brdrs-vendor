"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { BarList, LineChart } from "@/kit/charts";
import { Btn, Empty, Lines, NavTabs, Page, Pills, RowLink, Select, Sheet, Status, Table, Tile } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { setWorkspace } from "@/lib/api/workspace";
import { downloadCsv } from "@/lib/csv";
import { Banner } from "./banner";
import { findBusiness, isOpen, LOOK, useBusinesses, type Business } from "./businesses";
import { countryOf, day, money } from "./data";
import { BOOKINGS, EARNED, MONTHS, PAYOUTS, STATEMENTS, type AcrossBooking, type AcrossPayout } from "./together";
import "./join.css";

const VIEWS = [["", "Today"], ["bookings", "Bookings"], ["earnings", "Earnings"], ["payouts", "Payouts"], ["statements", "Statements"]] as const;
const at = (v: string) => (v ? `/businesses?view=${v}` : "/businesses");
const coin = (b: Business | undefined) => (b ? countryOf(b.country).money : "NGN");
const Name = ({ b }: { b?: Business }) => <>{b?.name ?? "A business you've left"}</>;

/** Opens a business in the rest of the portal. The switcher does the same. */
export function useOpenBusiness() {
  const router = useRouter(), queries = useQueryClient();
  return (id: string, to = "/") => { setWorkspace({ vendorId: id, branchId: null }); router.push(to); void queries.resetQueries(); };
}

export function AllBusinesses() {
  const params = useSearchParams(), view = params.get("view") ?? "", saved = useBusinesses(), list = params.get("show") === "one" ? saved.slice(0, 1) : saved;
  const tabs = VIEWS.map(([id, name]) => ({ to: at(id), name }));
  // On a phone the last tabs sit off the edge, so bring the open one into view.
  useEffect(() => {
    const open = document.querySelector<HTMLElement>('[aria-label="Across all businesses"] [aria-current]');
    if (open?.parentElement) open.parentElement.scrollLeft = open.offsetLeft - 16;
  }, [view]);
  return (
    <Page title="Your businesses" intro={list.length > 1 ? "Everything you run on BRDRS, side by side. Each business keeps its own payouts, documents and statements." : "Add another whenever you're ready. Each one keeps its own payouts, documents and statements."} actions={<><Btn kind="soft" to="/businesses/team">People</Btn><Btn to="/businesses/new"><Plus aria-hidden />Add a business</Btn></>}>
      {list.length > 1 && <NavTabs label="Across all businesses" items={tabs} path={at(view)} />}
      {view === "bookings" ? <Bookings list={list} /> : view === "earnings" ? <Earnings list={list} /> : view === "payouts" ? <Payouts list={list} /> : view === "statements" ? <Statements list={list} /> : <Today list={list} />}
    </Page>
  );
}

function Today({ list }: { list: Business[] }) {
  const today = BOOKINGS.filter((b) => b.state === "Arriving today" && findBusiness(list, b.business)), asks = BOOKINGS.filter((b) => b.state === "Requested" && findBusiness(list, b.business));
  const [open, setOpen] = useState<AcrossBooking | null>(null);
  const line = (b: Business) => {
    if (!isOpen(b.standing)) return `${b.city}, ${countryOf(b.country).name}`;
    const a = today.filter((x) => x.business === b.id).length, r = asks.filter((x) => x.business === b.id).length;
    return [a && `${a} arriving today`, r && `${r} waiting for your answer`].filter(Boolean).join(", ") || `Quiet today in ${b.city}`;
  };
  const row = (b: AcrossBooking) => <RowLink key={b.ref} onClick={() => setOpen(b)} title={b.guest} note={<>{b.what}, <Name b={findBusiness(list, b.business)} /></>} end={b.state === "Requested" ? <span className="k-soft">{day(b.when)}</span> : undefined} />;
  return (
    <>
      {list.filter((b) => !["live", "approved"].includes(b.standing)).map((b) => <Banner key={b.id} name={b.name} standing={b.standing} id={b.id} />)}
      <div className="j-homes" data-n={list.length}>{list.map((b) => <Tile key={b.id} to={`/businesses/manage?id=${b.id}`} img={b.img} title={b.name} note={line(b)} status={<Status tone={LOOK[b.standing].tone}>{LOOK[b.standing].label}</Status>} />)}</div>
      {list.length > 1 && <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <section><h2 className="k-h2 mb-1">Waiting for your answer</h2><div className="j-links">{asks.length ? asks.map(row) : <p className="k-soft py-4">Nothing waiting. Nice.</p>}</div></section>
        <section><h2 className="k-h2 mb-1">Arriving today</h2><div className="j-links">{today.length ? today.map(row) : <p className="k-soft py-4">Nobody arrives today.</p>}</div></section>
      </div>}
      <BookingSheet booking={open} list={list} onClose={() => setOpen(null)} />
    </>
  );
}

const TONE = { "Arriving today": "good", Confirmed: "plain", Requested: "warn", Paid: "good", Scheduled: "info", Held: "plain" } as const;
function BookingSheet({ booking, list, onClose }: { booking: AcrossBooking | null; list: Business[]; onClose: () => void }) {
  const go = useOpenBusiness(), b = findBusiness(list, booking?.business);
  return (
    <Sheet side open={Boolean(booking)} onClose={onClose} title={booking?.guest ?? ""} actions={b && <Btn onClick={() => go(b.id, "/bookings")}>Open {b.name}</Btn>}>
      {booking && <div className="grid gap-6"><div><Status tone={TONE[booking.state]}>{booking.state}</Status></div><Lines rows={[{ label: "Business", value: <Name b={b} /> }, { label: "Booked", value: booking.what }, { label: "Date", value: day(booking.when) }, { label: "Booking number", value: booking.ref }]} total={{ label: "Guest pays", value: money(booking.amount, coin(b)) }} /><p className="k-soft leading-relaxed">To accept, change or message this guest, open the business it belongs to.</p></div>}
    </Sheet>
  );
}
const Filter = ({ list, value, onPick }: { list: Business[]; value: string; onPick: (id: string) => void }) => <Pills label="Show one business" items={[{ id: "all", name: "All of them" }, ...list.filter((b) => isOpen(b.standing)).map((b) => ({ id: b.id, name: b.name }))]} value={value} onPick={onPick} />;

function Bookings({ list }: { list: Business[] }) {
  const [only, setOnly] = useState("all"), [open, setOpen] = useState<AcrossBooking | null>(null);
  const rows = BOOKINGS.filter((b) => findBusiness(list, b.business) && (only === "all" || b.business === only));
  return (
    <>
      <Filter list={list} value={only} onPick={setOnly} />
      <div className="j-flat"><Table label="Bookings across all businesses" rows={rows} keyOf={(r) => r.ref} onOpen={setOpen} empty={<Empty title="No bookings here yet" actions={<Btn kind="soft" onClick={() => setOnly("all")}>Show all of them</Btn>}>They&apos;ll show up as guests book.</Empty>} columns={[
        { head: "Guest", cell: (r) => <b>{r.guest}</b> }, { head: "Business", cell: (r) => <Name b={findBusiness(list, r.business)} /> }, { head: "Booked", cell: (r) => r.what }, { head: "Date", cell: (r) => day(r.when) },
        { head: "Status", cell: (r) => <Status tone={TONE[r.state]}>{r.state}</Status> }, { head: "Amount", end: true, cell: (r) => money(r.amount, coin(findBusiness(list, r.business))) },
      ]} /></div>
      <BookingSheet booking={open} list={list} onClose={() => setOpen(null)} />
    </>
  );
}

/** Currencies are never added together: a total in two currencies would be a guess. */
function Earnings({ list }: { list: Business[] }) {
  const earning = list.filter((b) => EARNED[b.id]), codes = [...new Set(earning.map(coin))];
  const [code, setCode] = useState(codes[0] ?? "NGN");
  const mine = earning.filter((b) => coin(b) === code), latest = MONTHS.length - 1, total = (i: number) => mine.reduce((n, b) => n + EARNED[b.id][i], 0);
  const short = (n: number) => money(n >= 1e6 ? Math.round(n / 1e5) / 10 : n >= 1e4 ? Math.round(n / 1e3) : n, code) + (n >= 1e6 ? "m" : n >= 1e4 ? "k" : "");
  if (!earning.length) return <Empty title="Nothing earned yet">Once a business has had its first guests, what it earned shows here.</Empty>;
  return (
    <div className="grid gap-x-16 gap-y-12 xl:grid-cols-[7fr_4fr]">
      <section className="grid content-start gap-7">
        <div className="flex flex-wrap items-end justify-between gap-5"><div><h2 className="k-soft">Earned in December</h2><p className="mt-2 text-[clamp(40px,5vw,68px)] leading-none font-extrabold tracking-[-.045em] tabular-nums">{money(total(latest), code)}</p><p className="k-soft mt-3">{money(total(latest - 1), code)} in November, before any BRDRS fee</p></div>{codes.length > 1 && <Pills label="Currency" items={codes.map((c) => ({ id: c, name: c }))} value={code} onPick={setCode} />}</div>
        <LineChart label={`Earnings by month in ${code}`} days={MONTHS} series={mine.map((b) => ({ name: b.name, values: EARNED[b.id] }))} format={short} />
      </section>
      <section className="grid content-start gap-6"><h2 className="k-h2">December by business</h2><BarList label="December by business" items={[...mine].sort((a, b) => EARNED[b.id][latest] - EARNED[a.id][latest]).map((b) => ({ name: b.name, value: EARNED[b.id][latest] }))} format={(n) => money(n, code)} />
        {codes.length > 1 && <p className="k-soft text-[15px] leading-relaxed">Businesses paid in different currencies are kept apart. Pick another currency to see the rest.</p>}</section>
    </div>
  );
}

function Payouts({ list }: { list: Business[] }) {
  const [only, setOnly] = useState("all");
  const rows = PAYOUTS.filter((p) => findBusiness(list, p.business) && (only === "all" || p.business === only)), of = (p: AcrossPayout) => findBusiness(list, p.business);
  const due = rows.filter((p) => p.state !== "Paid"), sums = [...new Set(due.map((p) => coin(of(p))))].map((c) => money(due.filter((p) => coin(of(p)) === c).reduce((n, p) => n + p.amount, 0), c));
  const part = (title: string, items: AcrossPayout[]) => items.length > 0 && <section><h2 className="k-h2 mb-1">{title}</h2><div className="j-links">{items.map((p) => <RowLink key={p.ref} title={<Name b={of(p)} />} note={<>{p.state === "Held" ? "Held until the stay, then due" : p.state === "Paid" ? "Paid" : "Due"} {day(p.when)}, to {of(p)?.paid}</>} end={<span className="text-lg font-bold tabular-nums">{money(p.amount, coin(of(p)))}</span>} />)}</div></section>;
  return (
    <>
      <Filter list={list} value={only} onPick={setOnly} />
      {sums.length > 0 && <div><p className="k-soft">On its way to you</p><p className="mt-2 text-[clamp(34px,4.4vw,60px)] leading-[1.05] font-extrabold tracking-[-.045em] tabular-nums">{sums.join(" and ")}</p></div>}
      {rows.length ? <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">{part("Coming up", due)}{part("Paid", rows.filter((p) => p.state === "Paid"))}</div> : <Empty title="No payouts yet" actions={<Btn kind="soft" onClick={() => setOnly("all")}>Show all of them</Btn>}>They start once guests have been.</Empty>}
    </>
  );
}

/** Each business gets its own statement, because each one files its own tax. */
function Statements({ list }: { list: Business[] }) {
  const [month, setMonth] = useState(STATEMENTS[0].id), name = STATEMENTS.find((s) => s.id === month)?.name ?? "";
  const get = (b: Business) => {
    const i = MONTHS.length - 2 - STATEMENTS.findIndex((s) => s.id === month), earned = EARNED[b.id][i];
    downloadCsv(`${b.name.toLowerCase().replaceAll(" ", "-")}-${month}.csv`, ["Statement", "Business", "Currency", "Earned"], [[name, b.name, coin(b), earned]]);
    toast(`${b.name} statement downloaded`);
  };
  return (
    <div className="grid gap-8">
      <div className="max-w-xs"><Select label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{STATEMENTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
      <div className="j-links max-w-4xl">{list.map((b) => EARNED[b.id]
        ? <RowLink key={b.id} img={b.img} title={b.name} note={`${name}, in ${coin(b)}`} end={<Btn kind="soft" small onClick={() => get(b)}><Download aria-hidden />Download<span className="sr-only"> {b.name}</span></Btn>} />
        : <RowLink key={b.id} img={b.img} title={b.name} note="Its first statement comes after its first month live." />)}</div>
      <p className="k-soft max-w-[60ch] text-[15px] leading-relaxed">Statements are kept separate for each business, so you can hand each one to the right accountant.</p>
    </div>
  );
}

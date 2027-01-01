"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { BarList, LineChart } from "@/kit/charts";
import { Btn, Empty, Lines, Loading, NavTabs, Notice, Page, Pills, RowLink, Select, Sheet, Status, Table, Tile } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useAcrossBookings, useAcrossEarnings, useAcrossPayouts, type AcrossBooking } from "@/lib/api/across";
import { useBusinessRows, usePastBusinesses, usePastStatements, type PastBusiness } from "@/lib/api/businesses";
import { useCan, useMe } from "@/lib/api/me";
import { useDownloadBookings, type Currency, type PayoutList } from "@/lib/api/payments";
import { setWorkspace } from "@/lib/api/workspace";
import { bookingHref } from "@/components/bookings/status";
import { downloadCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { addDays, day, longDay, month, plural } from "@/features/selling/lib";
import { lengthOf, wantOf } from "@/features/selling/bookings/words";
import { Ready } from "@/features/selling/ui";
import { Banner, hasNews } from "./banner";
import { findBusiness, isApplication, isOpen, lookOf, ownsOne, placeOf, useBusinesses, type Business } from "./businesses";
import "./join.css";

const VIEWS = [["", "Today"], ["bookings", "Bookings"], ["earnings", "Earnings"], ["payouts", "Payouts"], ["statements", "Statements"]] as const;
const MONEY = ["earnings", "payouts", "statements"];
const at = (v: string) => (v ? `/businesses?view=${v}` : "/businesses");
type Props = { list: Business[]; /** The ones that are open. */ ids: string[] };
const Name = ({ b }: { b?: Business }) => <>{b?.name ?? "A business you've left"}</>;

/** Opens a business in the rest of the portal. The switcher does the same. */
export function useOpenBusiness() {
  const router = useRouter(), queries = useQueryClient();
  return (id: string, to = "/") => { setWorkspace({ vendorId: id, branchId: null }); router.push(to); void queries.resetQueries(); };
}

export function AllBusinesses() {
  const params = useSearchParams(), view = params.get("view") ?? "", saved = useBusinesses(), list = params.get("show") === "one" ? saved.slice(0, 1) : saved;
  const rows = useBusinessRows(), here = useCan()("PAYMENTS"), { memberships, staff } = useMe(), money = MONEY.includes(view);
  // Somebody can own one business and be on the front desk of another.
  const can = LIVE ? list.some((b) => !isApplication(b) && b.role !== "FRONT_DESK") : here, owner = LIVE ? ownsOne(list) : staff.role === "OWNER";
  // Money and people are for those whose role can see them.
  const tabs = VIEWS.filter(([id]) => can || !MONEY.includes(id)).map(([id, name]) => ({ to: at(id), name }));
  // Only the businesses that are open have bookings and money to show.
  const ids = list.filter((b) => (LIVE ? !isApplication(b) : isOpen(b.standing) && memberships.some((m) => m.vendorId === b.id))).map((b) => b.id), parts = { list, ids };
  // On a phone the last tabs sit off the edge, so bring the open one into view.
  useEffect(() => {
    const open = document.querySelector<HTMLElement>('[aria-label="Across all businesses"] [aria-current]');
    if (open?.parentElement) open.parentElement.scrollLeft = open.offsetLeft - 16;
  }, [view]);
  return (
    <Page title="Your businesses" intro={!owner && list.length > 0 ? "The ones you help to run." : list.length > 1 ? "Everything you run on BRDRS, side by side. Each business keeps its own payouts, documents and statements." : "Add another whenever you're ready. Each one keeps its own payouts, documents and statements."} actions={owner && <><Btn kind="soft" to="/businesses/team">People</Btn><Btn to="/businesses/new"><Plus aria-hidden />Add a business</Btn></>}>
      {list.length > 1 && <NavTabs label="Across all businesses" items={tabs} path={at(view)} />}
      <Ready what="your businesses" query={rows}>{money && !can ? <Empty mood="lost" title="You can’t see the money" actions={<Btn to="/businesses">Back to today</Btn>}>Ask the owner if you need to.</Empty>
        : view === "bookings" ? <Bookings {...parts} /> : view === "earnings" ? <Earnings {...parts} /> : view === "payouts" ? <Payouts {...parts} /> : view === "statements" ? <Statements {...parts} /> : <Today {...parts} />}</Ready>
    </Page>
  );
}

type Asked = { isPending: boolean; isError: boolean; refetch: () => void };
/** Waits for every business, and says so if one of them didn't answer. */
const Waiting = ({ of, what }: { of: Asked; what: string }) => of.isPending ? <Loading>Asking each business…</Loading> : of.isError ? <Notice tone="bad" title={`We couldn’t load all of ${what}`} actions={<Btn small kind="white" onClick={of.refetch}>Try again</Btn>}>Some of it may be missing below.</Notice> : null;

const stateOf = (b: AcrossBooking, today: string) => (b.status === "REQUESTED" ? (b.offeredAnotherTime ? { name: "You offered another time", tone: "plain" as const } : { name: "Asked to come", tone: "warn" as const }) : b.date === today ? { name: "Arriving today", tone: "good" as const } : { name: "Confirmed", tone: "plain" as const });
const booked = (b: AcrossBooking) => { const what = b.detail ?? (LIVE && b.stay ? { ...b, items: [] } : null); return what ? `${wantOf(what).replace(/^an? |^the /, "").replace(/^./, (c) => c.toUpperCase())}${b.stay ? `, ${lengthOf(b)}` : ""}` : b.stay ? lengthOf(b) : plural(b.partySize, "guest"); };
const paid = (b: AcrossBooking) => { const { totalAmount: total, currency } = b.detail ?? b; return total === undefined ? "…" : formatMoney(total, currency); };

function Today({ list, ids }: Props) {
  const { today } = useMe(), across = useAcrossBookings(ids, today, addDays(today, 90));
  const arriving = across.bookings.filter((b) => b.status === "CONFIRMED" && b.date === today), asks = across.bookings.filter((b) => b.status === "REQUESTED" && !b.offeredAnotherTime);
  const [open, setOpen] = useState<AcrossBooking | null>(null);
  const line = (b: Business) => {
    if (!ids.includes(b.id)) return placeOf(b);
    const a = arriving.filter((x) => x.vendorId === b.id).length, r = asks.filter((x) => x.vendorId === b.id).length;
    return across.isPending || across.isError ? b.city : [a && `${a} arriving today`, r && `${r} waiting for your answer`].filter(Boolean).join(", ") || (b.city ? `Quiet today in ${b.city}` : "Quiet today");
  };
  const row = (b: AcrossBooking) => <RowLink key={b.id} onClick={() => setOpen(b)} title={b.guestName} note={<>{booked(b)}, <Name b={findBusiness(list, b.vendorId)} /></>} end={b.status === "REQUESTED" ? <span className="k-soft">{day(b.date)}</span> : undefined} />;
  return (
    <>
      {list.filter((b) => !["live", "approved"].includes(b.standing) && hasNews(b)).map((b) => <Banner key={b.id} name={b.name} standing={b.standing} id={b.id} owner={!LIVE || b.role === "OWNER"} />)}
      <div className="j-homes" data-n={list.length}>{list.map((b) => <Tile key={b.id} to={isApplication(b) ? `/status?business=${b.id}` : `/businesses/manage?id=${b.id}`} img={b.img} title={b.name} note={line(b)} status={<Status tone={lookOf(b).tone}>{lookOf(b).label}</Status>} />)}</div>
      {ids.length > 1 && <><Waiting of={across} what="your bookings" />{!across.isPending && <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <section><h2 className="k-h2 mb-1">Waiting for your answer</h2><div className="j-links">{asks.length ? asks.map(row) : <p className="k-soft py-4">Nothing waiting. Nice.</p>}</div></section>
        <section><h2 className="k-h2 mb-1">Arriving today</h2><div className="j-links">{arriving.length ? arriving.map(row) : <p className="k-soft py-4">Nobody arrives today.</p>}</div></section>
      </div>}</>}
      {list.length < 2 && <Past />}
      <BookingSheet booking={open} list={list} onClose={() => setOpen(null)} />
    </>
  );
}

function BookingSheet({ booking: b, list, onClose }: { booking: AcrossBooking | null; list: Business[]; onClose: () => void }) {
  const go = useOpenBusiness(), { today } = useMe(), mine = findBusiness(list, b?.vendorId), state = b && stateOf(b, today);
  return (
    <Sheet side open={Boolean(b)} onClose={onClose} title={b?.guestName ?? ""} actions={b && mine && <Btn onClick={() => go(mine.id, bookingHref(b))}>{b.status === "REQUESTED" ? "Answer" : "Open the booking"}</Btn>}>
      {b && state && <div className="grid gap-6"><div><Status tone={state.tone}>{state.name}</Status></div><Lines rows={[{ label: "Business", value: <Name b={mine} /> }, { label: "Booked", value: booked(b) }, { label: "Date", value: b.stay ? day(b.date) : `${day(b.date)}, ${b.startTime}` }, { label: "Booking number", value: b.reference }]} total={{ label: "Guest pays", value: paid(b) }} /><p className="k-soft leading-relaxed">This takes you into {mine?.name ?? "that business"}, where you can answer, change it or write to them.</p></div>}
    </Sheet>
  );
}
const Filter = ({ list, ids, value, onPick }: Props & { value: string; onPick: (id: string) => void }) => <Pills label="Show one business" items={[{ id: "all", name: "All of them" }, ...list.filter((b) => ids.includes(b.id)).map((b) => ({ id: b.id, name: b.name }))]} value={value} onPick={onPick} />;

function Bookings({ list, ids }: Props) {
  const { today } = useMe(), across = useAcrossBookings(ids, today, addDays(today, 90));
  const [only, setOnly] = useState("all"), [open, setOpen] = useState<AcrossBooking | null>(null), rows = across.bookings.filter((b) => only === "all" || b.vendorId === only);
  return (
    <>
      <Filter list={list} ids={ids} value={only} onPick={setOnly} />
      <Waiting of={across} what="your bookings" />
      {!across.isPending && <div className="j-flat"><Table label="Bookings across all businesses" rows={rows} keyOf={(r) => r.id} onOpen={setOpen} empty={<Empty title="Nothing booked in the next three months" actions={only !== "all" && <Btn kind="soft" onClick={() => setOnly("all")}>Show all of them</Btn>}>They&apos;ll show up as guests book.</Empty>} columns={[
        { head: "Guest", cell: (r) => <b>{r.guestName}</b> }, { head: "Business", cell: (r) => <Name b={findBusiness(list, r.vendorId)} /> }, { head: "Booked", cell: booked }, { head: "Date", cell: (r) => day(r.date) },
        { head: "Status", cell: (r) => { const s = stateOf(r, today); return <Status tone={s.tone}>{s.name}</Status>; } }, { head: "Amount", end: true, cell: paid },
      ]} /></div>}
      <BookingSheet booking={open} list={list} onClose={() => setOpen(null)} />
    </>
  );
}

/** This month so far and the ones before it, oldest first. */
function monthsTo(today: string, many: number) {
  const [y, m] = today.split("-").map(Number), first = (back: number) => new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
  return Array.from({ length: many }, (_, i) => { const back = many - 1 - i; return { from: first(back), to: back ? addDays(first(back - 1), -1) : today }; });
}

/** Currencies are never added together: a total in two currencies would be a guess. */
function Earnings({ list, ids }: Props) {
  const { today } = useMe(), months = monthsTo(today, 6), reports = useAcrossEarnings(ids, months), last = months.length - 1;
  // The same "yours" as each business's own statement: after fees, refunds and anything on hold.
  const lines = reports.each.flatMap((r) => [...new Set(r.months.flatMap((m) => (m ?? []).map((c) => c.currency)))].map((currency) => ({ id: r.vendorId, name: findBusiness(list, r.vendorId)?.name ?? "", currency, values: r.months.map((m) => m?.find((c) => c.currency === currency)?.yours ?? 0) })));
  const codes = [...new Set(lines.map((l) => l.currency))], [picked, setCode] = useState<Currency | null>(null), code = picked && codes.includes(picked) ? picked : codes[0];
  const mine = lines.filter((l) => l.currency === code), total = (i: number) => mine.reduce((n, l) => n + l.values[i], 0), short = (iso: string) => month(iso).slice(0, 3), name = (i: number) => month(months[i].from).split(" ")[0];
  const brief = (n: number) => formatMoney(n >= 1e6 ? Math.round(n / 1e5) / 10 : n >= 1e4 ? Math.round(n / 1e3) : n, code) + (n >= 1e6 ? "m" : n >= 1e4 ? "k" : "");
  if (reports.isPending) return <Waiting of={reports} what="your earnings" />;
  if (!lines.length) return reports.isError ? <Waiting of={reports} what="your earnings" /> : <Empty title="Nothing earned yet">Once a business has had its first guests, what it earned shows here.</Empty>;
  return (
    <>
      <Waiting of={reports} what="your earnings" />
      <div className="grid gap-x-16 gap-y-12 xl:grid-cols-[7fr_4fr]">
        <section className="grid content-start gap-7">
          <div className="flex flex-wrap items-end justify-between gap-5"><div><h2 className="k-soft">Yours in {name(last)}, so far</h2><p className="mt-2 text-[clamp(40px,5vw,68px)] leading-none font-extrabold tracking-[-.045em] tabular-nums">{formatMoney(total(last), code)}</p><p className="k-soft mt-3">{formatMoney(total(last - 1), code)} in {name(last - 1)}. After BRDRS fees, refunds and anything on hold.</p></div>{codes.length > 1 && <Pills label="Currency" items={codes.map((c) => ({ id: c, name: c }))} value={code} onPick={setCode} />}</div>
          <LineChart label={`Earnings by month in ${code}`} days={months.map((m) => short(m.from))} series={mine.map((l) => ({ name: l.name, values: l.values }))} format={brief} />
        </section>
        <section className="grid content-start gap-6"><h2 className="k-h2">{name(last)} by business</h2><BarList label={`${name(last)} by business`} items={[...mine].sort((a, b) => b.values[last] - a.values[last]).map((l) => ({ name: l.name, value: l.values[last] }))} format={(n) => formatMoney(n, code)} />
          {codes.length > 1 && <p className="k-soft text-[15px] leading-relaxed">Money in different currencies is kept apart. Pick another currency to see the rest.</p>}</section>
      </div>
    </>
  );
}

type AcrossPayout = PayoutList["payouts"][number] & { vendorId: string; when: string | null };
function Payouts({ list, ids }: Props) {
  const go = useOpenBusiness(), across = useAcrossPayouts(ids), [only, setOnly] = useState("all");
  const rows: AcrossPayout[] = across.each.filter((e) => only === "all" || e.vendorId === only).flatMap(({ vendorId, data: { payouts, summary: s } }) => payouts.filter((p) => !p.sentAgainIn).map((p) => ({ ...p, vendorId, when: p.id === s.pending?.id ? s.pending.scheduledFor : p.id === s.processing?.id ? s.processing.expectedAt : null })));
  const due = rows.filter((p) => p.status !== "COMPLETED"), way = due.filter((p) => p.status !== "FAILED"), sums = [...new Set(way.map((p) => p.currency))].map((c) => formatMoney(way.filter((p) => p.currency === c).reduce((n, p) => n + p.netAmount, 0), c));
  const said = (p: AcrossPayout) => (p.status === "FAILED" ? "It came back. Check the bank details" : p.status === "PROCESSING" ? `On its way${p.when ? `, expected ${day(p.when)}` : ""}` : p.status === "PENDING" ? (p.when ? `Goes out ${day(p.when)}` : "Not sent yet") : `Paid, for ${day(p.periodStart)} to ${day(p.periodEnd)}`);
  const part = (title: string, items: AcrossPayout[]) => items.length > 0 && <section><h2 className="k-h2 mb-1">{title}</h2><div className="j-links">{items.map((p) => <RowLink key={p.id} onClick={() => go(p.vendorId, p.status === "FAILED" ? "/payments/fix" : `/payments/payouts?id=${p.id}`)} title={<Name b={findBusiness(list, p.vendorId)} />} note={said(p)} end={<span className="text-lg font-bold tabular-nums">{formatMoney(p.netAmount, p.currency)}</span>} />)}</div></section>;
  return (
    <>
      <Filter list={list} ids={ids} value={only} onPick={setOnly} />
      <Waiting of={across} what="your payouts" />
      {sums.length > 0 && <div><p className="k-soft">On its way to you</p><p className="mt-2 text-[clamp(34px,4.4vw,60px)] leading-[1.05] font-extrabold tracking-[-.045em] tabular-nums">{sums.join(" and ")}</p></div>}
      {rows.length ? <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">{part("Coming up", due)}{part("Paid", rows.filter((p) => p.status === "COMPLETED").slice(0, 6))}</div> : !across.isPending && <Empty title="No payouts yet" actions={only !== "all" && <Btn kind="soft" onClick={() => setOnly("all")}>Show all of them</Btn>}>They start once guests have been.</Empty>}
    </>
  );
}

/** Each business gets its own statement, because each one files its own tax. */
function Statements({ list, ids }: Props) {
  const { today } = useMe(), months = monthsTo(today, 4).slice(0, -1).reverse(), [from, setFrom] = useState(months[0].from), period = months.find((m) => m.from === from) ?? months[0];
  const reports = useAcrossEarnings(ids, [period]), download = useDownloadBookings();
  const get = (b: Business, currency: Currency) => download.mutate({ fileName: `${b.name.toLowerCase().replaceAll(" ", "-")}-${from.slice(0, 7)}-${currency}.csv`, ...period, currency, vendorId: b.id }, { onSuccess: () => toast(`${b.name} statement downloaded`), onError: () => toast("We couldn’t download that. Try again.") });
  return (
    <div className="grid gap-8">
      <div className="max-w-xs"><Select label="Month" value={from} onChange={(e) => setFrom(e.target.value)}>{months.map((m) => <option key={m.from} value={m.from}>{month(m.from)}</option>)}</Select></div>
      <Waiting of={reports} what="your statements" />
      {!reports.isPending && <div className="j-links max-w-4xl">{list.flatMap((b) => {
        const taken = reports.each.find((r) => r.vendorId === b.id)?.months[0] ?? [];
        return taken.length ? taken.map((c) => <RowLink key={b.id + c.currency} img={b.img} title={b.name} note={`${formatMoney(c.yours, c.currency)} yours in ${month(from)}`} end={<Btn kind="soft" small onClick={() => get(b, c.currency)}><Download aria-hidden />Download<span className="sr-only"> {b.name}</span></Btn>} />)
          : [<RowLink key={b.id} img={b.img} title={b.name} note={ids.includes(b.id) ? `Nothing taken in ${month(from)}.` : "Its first statement comes after its first month live."} />];
      })}</div>}
      <p className="k-soft max-w-[60ch] text-[15px] leading-relaxed">Statements are kept separate for each business, so you can hand each one to the right accountant.</p>
      <Past />
    </div>
  );
}

/** One they closed or handed over. Its statements stay with whoever ran it. */
export function Past() {
  const { data = [], isError, refetch } = usePastBusinesses(), [open, setOpen] = useState<PastBusiness | null>(null);
  if (isError) return <Notice tone="bad" title="We couldn’t load the businesses you used to run" actions={<Btn small kind="white" onClick={() => void refetch()}>Try again</Btn>} />;
  return data.length > 0 && (
    <section className="max-w-4xl"><h2 className="k-h2 mb-1">Businesses you used to run</h2>
      <div className="j-links">{data.map((b) => <RowLink key={b.id + b.on} onClick={() => setOpen(b)} title={b.name} note={`${b.how === "closed" ? "Closed" : "Handed over"} on ${longDay(b.on.slice(0, 10))}`} end={<span className="k-link">Statements</span>} />)}</div>
      <Sheet side open={Boolean(open)} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <PastStatements b={open} />}</Sheet>
    </section>
  );
}
function PastStatements({ b }: { b: PastBusiness }) {
  const query = usePastStatements(b.id), rows = query.data?.statements;
  const get = () => downloadCsv(`${b.name.toLowerCase().replaceAll(" ", "-")}-statements.csv`, ["Month", "Currency", "Bookings", "Guests paid", "BRDRS fee", "Refunded", "On hold for a dispute", "Yours"], (rows ?? []).map((s) => [s.month, s.currency, s.bookings, s.guestsPaid, -s.fee, -s.refunded, -s.held, s.yours]));
  // No `Ready`: that needs an open business, and somebody who left may not have one.
  if (query.isError) return <Notice tone="bad" title="We couldn’t load its statements" actions={<Btn small kind="white" onClick={() => void query.refetch()}>Try again</Btn>} />;
  if (!rows) return <Loading>Loading its statements…</Loading>;
  return rows.length ? <div className="grid gap-6"><Lines rows={rows.map((s) => ({ label: month(`${s.month}-01`), value: `${formatMoney(s.yours, s.currency)} yours, ${plural(s.bookings, "booking")}` }))} /><div><Btn kind="soft" onClick={get}><Download aria-hidden />Download them all</Btn></div></div> : <p className="k-soft leading-relaxed">It took no money through BRDRS while you ran it.</p>;
}

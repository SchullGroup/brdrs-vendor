"use client";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Failed, Loaded } from "@/components/parts";
import { Btn, Empty, Field, FormAlert, Lines, Loading, Notice, Page, Pills, Status, Table } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useCan, useMe } from "@/lib/api/me";
import { useDownloadBookings, useDownloadInvoice, useInvoice, useReports, useStatements, type Currency, type MonthStatement, type Report } from "@/lib/api/payments";
import { downloadCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { printPage } from "@/lib/print";
import { useSaving } from "@/lib/saving";
import { addDays, longDay, month, plural, useShow } from "../lib";
import { useSaveTax, useTax } from "../settings/store";
import { Group, Ready, Sheet, Split } from "../ui";

type Sums = Report["currencies"][number]["summary"];
interface Statement { id: string; from: string; to: string; currency: Currency; sums: Sums; ready: boolean }
const MONTHS = 4;

/** The month so far and the ones before it. */
function monthsTo(today: string) {
  return Array.from({ length: MONTHS }, (_, i) => {
    const [y, m] = today.split("-").map(Number), from = new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 10), next = new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 10);
    return { from, to: i ? addDays(next, -1) : today };
  });
}
/** A month as BRDRS adds it up, in the shape the page shows. */
function fromMonth(s: MonthStatement, today: string): Statement {
  const [from, to] = [`${s.month}-01`, addDays(`${addDays(`${s.month}-28`, 4).slice(0, 7)}-01`, -1)];
  return { id: `${s.month}-${s.currency}`, from, to: s.ready ? to : today, currency: s.currency, ready: s.ready, sums: { capturedBookings: s.bookings, grossValue: s.guestsPaid, brdrsFee: s.fee, netBeforeAdjustments: s.guestsPaid - s.fee, completedRefunds: s.refunded, disputedNetHeld: s.held, availableNet: s.yours } };
}
export function StatementsPage() {
  const { today } = useMe(), live = useStatements(36);
  if (!LIVE) return <DemoStatements />;
  return <Ready what="your statements" area="PAYMENTS" query={live}>{live.data && <Statements list={live.data.statements.map((s) => fromMonth(s, today))} feeNote={live.data.feeNote} />}</Ready>;
}
function DemoStatements() {
  const { today } = useMe(), periods = monthsTo(today), reports = useReports(periods), show = useShow(), broken = reports.find((r) => r.isError);
  const list = reports.flatMap((r, i) => (r.data?.currencies ?? []).filter((c) => c.transactions.length).map((c): Statement => ({ id: `${periods[i].from.slice(0, 7)}-${c.currency}`, ...periods[i], currency: c.currency, sums: c.summary, ready: i > 0 })));
  return (
    <Ready what="your statements" area="PAYMENTS">
      {broken && !list.length ? <Empty mood="oops" title="We couldn’t load your statements" actions={<Btn onClick={() => reports.forEach((r) => r.refetch())}>Try again</Btn>}>Check your connection. Nothing you saved has been lost.</Empty>
        : reports.some((r) => r.isPending) ? <Loading>Adding up your statements…</Loading>
        : <Statements list={show === "empty" ? [] : list} feeNote={reports[0]?.data?.feeNote ?? ""} />}
    </Ready>
  );
}

function Statements({ list, feeNote }: { list: Statement[]; feeNote: string }) {
  const show = useShow(), { vendor, user, today } = useMe(), download = useDownloadBookings(), [open, setOpen] = useState<Statement | null>(show === "statement" ? (list.find((s) => s.ready) ?? null) : null);
  const [edit, setEdit] = useState(show === "tax"), tax = useTax(vendor.id, { name: vendor.name, id: "", email: user.email }), [form, setForm] = useState(tax), badEmail = !/^\S+@\S+\.\S+$/.test(form.email.trim());
  const m = (n: number, s: Statement) => formatMoney(n, s.currency), years = [...new Set(list.map((s) => s.from.slice(0, 4)))], [picked, setYear] = useState<string>(), year = picked ?? (LIVE ? years[0] : undefined) ?? today.slice(0, 4), over = year < today.slice(0, 4), thisYear = list.filter((s) => s.from.startsWith(year)), codes = [...new Set(thisYear.map((s) => s.currency))];
  const can = useCan()("ACCOUNT", "FULL"), saveTax = useSaveTax(), saving = useSaving();
  const save = (s: Statement) => download.mutate({ fileName: `brdrs-statement-${s.id}.csv`, from: s.from, to: s.to, currency: s.currency }, { onSuccess: () => toast("Statement downloaded") });
  const add = (code: Currency, what: (s: Sums) => number) => thisYear.filter((s) => s.currency === code).reduce((n, s) => n + what(s.sums), 0);
  return (
    <Page title="Statements and tax" intro={`One statement a month for ${vendor.name}. Your other businesses have their own.`}>
      {!list.length ? <Empty mood="waiting" title="Your first statement is on its way" actions={<Btn to="/payments/earnings">See your earnings</Btn>}>It’s ready after the end of your first month with a booking. We’ll email you.</Empty> : (
        <Split aside={
          <>
            <Group title="Tax details" note="Printed on every statement. Guests never see it." action={(!LIVE || can) && <Btn small kind="soft" onClick={() => { setForm(tax); saving.clear(); setEdit(true); }}>Edit</Btn>}><Lines rows={[{ label: "Name", value: tax.name }, { label: "Tax number", value: tax.id || "Not added" }, { label: "Sent to", value: tax.email }]} /></Group>
            <Group title={`Tax year ${year}`} note="The months listed here, in one file for your accountant.">
              {LIVE && years.length > 1 && <div className="mb-4"><Pills label="Tax year" value={year} onPick={setYear} items={years.map((id) => ({ id, name: id }))} /></div>}
              <Lines rows={codes.flatMap((c) => [{ label: codes.length > 1 ? `Guests paid (${c})` : "Guests paid", value: formatMoney(add(c, (s) => s.grossValue), c) }, { label: codes.length > 1 ? `BRDRS fees (${c})` : "BRDRS fees", value: formatMoney(add(c, (s) => s.brdrsFee), c) }])} />
              <div className="k-acts mt-4"><Btn small kind="soft" onClick={() => { downloadCsv(`brdrs-tax-summary-${year}.csv`, ["Month", "Currency", "Bookings", "Guests paid", "BRDRS fee", "Refunds", "Yours"], thisYear.map((s) => [month(s.from), s.currency, s.sums.capturedBookings, s.sums.grossValue, -s.sums.brdrsFee, -s.sums.completedRefunds, s.sums.availableNet])); toast("Tax summary downloaded"); }}><Download aria-hidden className="size-4" />Download summary{over ? "" : " so far"}</Btn><Btn small kind="ghost" to="/payments/reports">Pick your own dates</Btn></div>
              {/* TODO(copy): which tax forms BRDRS must give vendors in each country. */}
              <p className="k-soft mt-4 text-sm leading-relaxed">{over ? "" : "The full year is ready once December closes. "}This isn’t tax advice, so check with your accountant.</p></Group>
          </>
        }>
          <Failed error={download.error} fallback="We couldn’t download the statement. Try again." />
          <div className="k-card flush"><Table label="Monthly statements" rows={list} keyOf={(s) => s.id} onOpen={setOpen} columns={[
            { head: "Month", cell: (s) => <><b>{month(s.from)}</b><small>{plural(s.sums.capturedBookings, "booking")}</small></> }, { head: "Guests paid", end: true, cell: (s) => m(s.sums.grossValue, s) }, { head: "Yours", end: true, cell: (s) => <span><b>{m(s.sums.availableNet, s)}</b>{s.sums.disputedNetHeld > 0 && <small>{m(s.sums.disputedNetHeld, s)} on hold</small>}</span> },
            { head: "Statement", end: true, cell: (s) => (s.ready ? <button type="button" className="sell-icon ml-auto" aria-label={`Download ${month(s.from)}`} title="Download" onClick={() => save(s)}><Download aria-hidden /></button> : <Status tone="warn">So far</Status>) },
          ]} /></div>
          <p className="k-soft text-sm">“Yours” is what guests paid, less fees, refunds and anything on hold for a dispute. {feeNote}</p>
        </Split>
      )}
      <Sheet side open={!!open} onClose={() => setOpen(null)} title={open ? `${month(open.from)}${open.ready ? "" : ", so far"}` : ""} actions={open && <><Btn busy={download.isPending} onClick={() => save(open)}><Download aria-hidden className="size-5" />Download CSV</Btn><Btn kind="soft" onClick={printPage}><Printer aria-hidden className="size-5" />Print or save as PDF</Btn></>}>
        {open && <div className="k-form gap-7" data-print>
          <h1 className="hidden text-3xl font-extrabold print:block">{vendor.name}: {month(open.from)}{open.ready ? "" : ", so far"}</h1>
          <p className="k-soft">{tax.name !== vendor.name || tax.id ? tax.name : "Made for your records"}{tax.id ? `, tax number ${tax.id}` : ""}. {longDay(open.from)} to {longDay(open.to)}.</p>
          <Lines rows={[{ label: `Guests paid, ${plural(open.sums.capturedBookings, "booking")}`, value: m(open.sums.grossValue, open) }, { label: "BRDRS fee", value: m(-open.sums.brdrsFee, open) }, ...(open.sums.completedRefunds ? [{ label: "Refunds", value: m(-open.sums.completedRefunds, open) }] : []), ...(open.sums.disputedNetHeld ? [{ label: "On hold for a dispute", value: m(-open.sums.disputedNetHeld, open) }] : [])]} total={{ label: "Yours", value: m(open.sums.availableNet, open) }} />
          {LIVE && <CommissionInvoice s={open} />}
          <p className="k-soft text-sm"><span className="print:hidden">The CSV lists every booking behind these numbers. </span>{feeNote}</p>
        </div>}
      </Sheet>
      <Sheet open={edit} onClose={() => setEdit(false)} title="Tax details" actions={<><Btn busy={saving.busy} disabled={!form.name.trim() || badEmail} onClick={async () => { if (await saving.run(() => saveTax(vendor.id, form), "Tax details saved")) setEdit(false); }}>Save details</Btn><Btn kind="soft" onClick={() => setEdit(false)}>Cancel</Btn></>}>
        <div className="k-form"><Field label="Name on your tax record" value={form.name} error={form.name.trim() ? undefined : "Add the name."} onChange={(e) => setForm({ ...form, name: e.target.value })} /><Field label="Tax number" hint="Leave it out if you don’t have one yet." value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} /><Field label="Send statements to" type="email" value={form.email} error={badEmail ? "Add a full email address." : undefined} onChange={(e) => setForm({ ...form, email: e.target.value })} />{LIVE ? <FormAlert message={saving.error} /> : <Notice title="Changes are used from the next statement">Older statements stay as they are.</Notice>}</div>
      </Sheet>
    </Page>
  );
}

/** What BRDRS charged for the month. It has already come out of what guests paid. */
function CommissionInvoice({ s }: { s: Statement }) {
  const invoice = useInvoice(s.from.slice(0, 7), s.currency), file = useDownloadInvoice();
  return (
    <Group title="BRDRS’s invoice" note={s.ready ? undefined : "It’s final once the month is over."} action={invoice.data && <Btn small kind="soft" className="print:hidden" busy={file.isPending} onClick={() => file.mutate(invoice.data)}><Download aria-hidden className="size-4" />Download invoice</Btn>}>
      <Loaded query={invoice} what="the invoice">{(i) => <>
        <Lines rows={[{ label: "Number", value: i.number }, { label: "Billed to", value: i.to.name }, ...(i.to.taxNumber ? [{ label: "Tax number", value: i.to.taxNumber }] : []), ...i.lines.map((l) => ({ label: l.what, value: formatMoney(l.amount, i.currency) }))]} total={{ label: "Total", value: formatMoney(i.total, i.currency) }} />
        <p className="k-soft mt-3 text-sm">{i.note}</p>
      </>}</Loaded>
      <Failed error={file.error} fallback="We couldn’t download the invoice. Try again." />
    </Group>
  );
}

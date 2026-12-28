"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { Btn, Empty, Field, Lines, Notice, Page, Status, Table } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { downloadCsv } from "@/lib/csv";
import { useMe } from "@/lib/api/me";
import { money, month, plural, useShow } from "../lib";
import { Group, Ready, Sheet, Split } from "../ui";
import { FEE_NOTE, STATEMENTS, type Statement } from "./data";

const net = (s: Statement) => s.total - s.fee - s.back;
export function StatementsPage() {
  const show = useShow(), { vendor } = useMe(), list = show === "empty" ? [] : STATEMENTS;
  const [open, setOpen] = useState<Statement | null>(show === "statement" ? STATEMENTS[1] : null), [edit, setEdit] = useState(show === "tax"), [tax, setTax] = useState({ name: "Marbella Group Ltd", id: "00000000-0000", email: "accounts@example.com" }), [form, setForm] = useState(tax);
  const save = (s: Statement) => { downloadCsv(`brdrs-statement-${s.id}.csv`, ["Sample statement", vendor.name, month(s.month)], [["Bookings", s.bookings], ["Guests paid", s.total], ["BRDRS fee", -s.fee], ["Refunds", -s.back], ["You received", net(s)]]); toast("Statement downloaded"); };
  const year = list.filter((s) => s.ready), badEmail = !form.email.includes("@");
  return (
    <Ready what="your statements" area="PAYMENTS">
      <Page title="Statements and tax" intro={`One statement a month for ${vendor.name}. Your other businesses have their own.`}>
        {!list.length ? <Empty mood="waiting" title="Your first statement is on its way" actions={<Btn to="/payments/earnings">See your earnings</Btn>}>It’s ready after the end of your first month with a booking. We’ll email you.</Empty> : (
          <Split aside={
            <>
              <Group title="Tax details" note="Printed on every statement. Guests never see it." action={<Btn small kind="soft" onClick={() => { setForm(tax); setEdit(true); }}>Edit</Btn>}><Lines rows={[{ label: "Name", value: tax.name }, { label: "Tax number", value: tax.id || "Not added" }, { label: "Sent to", value: tax.email }]} /></Group>
              <Group title="Tax year 2026" note="Everything in one file for your accountant."><Lines rows={[{ label: "Guests paid", value: money(year.reduce((n, s) => n + s.total, 0)) }, { label: "BRDRS fees", value: money(year.reduce((n, s) => n + s.fee, 0)) }]} />
                <div className="k-acts mt-4"><Btn small kind="soft" onClick={() => { downloadCsv("brdrs-tax-summary-2026.csv", ["Sample tax summary", vendor.name, "2026 so far"], [["Month", "Guests paid", "BRDRS fee", "Refunds"], ...year.map((s) => [month(s.month), s.total, -s.fee, -s.back])]); toast("Tax summary downloaded"); }}><Download aria-hidden className="size-4" />Download summary so far</Btn><Btn small kind="ghost" to="/payments/reports">Pick your own dates</Btn></div>
                {/* TODO(copy): which tax forms BRDRS must give vendors in each country. */}
                <p className="k-soft mt-4 text-sm leading-relaxed">The full year is ready once December closes. This isn’t tax advice, so check with your accountant.</p></Group>
            </>
          }>
            <div className="k-card flush"><Table label="Monthly statements" rows={list} keyOf={(s) => s.id} onOpen={(s) => s.ready && setOpen(s)} columns={[
              { head: "Month", cell: (s) => <><b>{month(s.month)}</b><small>{plural(s.bookings, "booking")}</small></> }, { head: "Guests paid", end: true, cell: (s) => money(s.total) }, { head: "You received", end: true, cell: (s) => <b>{money(net(s))}</b> },
              { head: "", end: true, cell: (s) => (s.ready ? <button type="button" className="sell-icon ml-auto" aria-label={`Download ${month(s.month)}`} onClick={() => save(s)}><Download aria-hidden /></button> : <Status tone="warn">So far</Status>) },
            ]} /></div>
            <p className="k-soft text-sm">{FEE_NOTE}</p>
          </Split>
        )}
        <Sheet side open={!!open} onClose={() => setOpen(null)} title={open ? month(open.month) : ""} actions={open && <><Btn onClick={() => save(open)}>Download</Btn><Btn kind="soft" onClick={() => { setOpen(null); toast(`Sent to ${tax.email}`); }}>Email it to me</Btn></>}>
          {open && <div className="k-form gap-7"><p className="k-soft">{vendor.name}. {tax.name}, tax number {tax.id}.</p><Lines rows={[{ label: plural(open.bookings, "booking"), value: money(open.total) }, { label: "BRDRS fee", value: money(-open.fee) }, ...(open.back ? [{ label: "Refunds", value: money(-open.back) }] : [])]} total={{ label: "You received", value: money(net(open)) }} /><p className="k-soft text-sm">{FEE_NOTE}</p></div>}
        </Sheet>
        <Sheet open={edit} onClose={() => setEdit(false)} title="Tax details" actions={<><Btn disabled={!form.name.trim() || badEmail} onClick={() => { setTax(form); setEdit(false); toast("Tax details saved"); }}>Save details</Btn><Btn kind="soft" onClick={() => setEdit(false)}>Cancel</Btn></>}>
          <div className="k-form"><Field label="Name on your tax record" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /><Field label="Tax number" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} /><Field label="Send statements to" type="email" value={form.email} error={badEmail ? "Add a full email address." : undefined} onChange={(e) => setForm({ ...form, email: e.target.value })} /><Notice title="Changes are used from the next statement">Older statements stay as they are.</Notice></div>
        </Sheet>
      </Page>
    </Ready>
  );
}

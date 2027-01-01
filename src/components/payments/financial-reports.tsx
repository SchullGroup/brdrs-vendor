"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Split } from "@/components/parts";
import { Btn, Card, Empty, Lines, Page, Table } from "@/kit/kit";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import {
  currencyName,
  useCurrencyChoice,
  useExportReport,
  useReport,
  type Currency,
  type Report,
  type ReportParams,
  type ReportType,
} from "@/lib/api/payments";
import { formatDateRange, formatMoney } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";
import { LIVE } from "@/lib/live";
import { printPage } from "@/lib/print";

const reportTypes: { type: ReportType; label: string }[] = [
  { type: "TRANSACTIONS_PAYOUTS", label: "Bookings and payouts" },
  { type: "TRANSACTIONS", label: "Bookings" },
  { type: "REFUNDS_DISPUTES", label: "Refunds and disputes" },
];

type Filters = { from: string; to: string; currency: Currency | "all"; type: ReportType };

// ["RF-201"] → "RF-201 is"; ["SK-1048", "SK-1051"] → "SK-1048 and SK-1051 are"
const listed = (ids: string[]) =>
  `${ids.length > 1 ? `${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}` : ids[0]} ${ids.length > 1 ? "are" : "is"}`;

export function FinancialReports() {
  const me = useMe();
  const branch = useCurrentBranch();
  const { codes } = useCurrencyChoice();
  // This month so far.
  const [draft, setDraft] = useState<Filters>(() => ({
    from: `${me.today.slice(0, 8)}01`,
    to: me.today,
    currency: "all",
    type: "TRANSACTIONS_PAYOUTS",
  }));
  const [generated, setGenerated] = useState(draft);
  const [error, setError] = useState<string>();
  const changed = JSON.stringify(draft) !== JSON.stringify(generated);

  const params: ReportParams = {
    from: generated.from,
    to: generated.to,
    currency: generated.currency === "all" ? undefined : generated.currency,
    type: generated.type,
    branchId: branch?.id,
  };
  const report = useReport(params);
  const exportCsv = useExportReport();

  function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.from || !draft.to) return setError("Pick both dates.");
    if (draft.from > draft.to) return setError("The first day can’t be after the last.");
    setError(undefined);
    setGenerated(draft);
  }

  return (
    <Page
      back={{ to: "/payments/statements", label: "Statements" }}
      title="Build a report"
      intro="Any dates you like, for your own books or your accountant."
      actions={
        <>
          <Btn kind="soft" disabled={!report.data} busy={exportCsv.isPending} onClick={() => exportCsv.mutate(params)}>
            <Download aria-hidden />
            Download CSV
          </Btn>
          <Btn kind="soft" disabled={!report.data} onClick={printPage}>
            <Printer aria-hidden />
            Print or save as PDF
          </Btn>
        </>
      }
    >
      <Failed error={exportCsv.error} fallback="We couldn’t download the report. Try again." />
      <Card className="print:hidden">
        <form onSubmit={generate} noValidate className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.1fr_1.2fr_auto]">
          <Field id="report-from" label="From" error={error}>
            <input {...control("report-from", error)} type="date" className={inputClass} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </Field>
          <Field id="report-to" label="To">
            <input id="report-to" type="date" aria-invalid={error ? true : undefined} className={inputClass} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          </Field>
          <Field id="report-currency" label="Currency">
            <Select id="report-currency" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as Filters["currency"] })}>
              <option value="all">All of them</option>
              {codes.map((c) => <option key={c} value={c}>{currencyName[c]}</option>)}
            </Select>
          </Field>
          <Field id="report-type" label="What to include">
            <Select id="report-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as ReportType })}>
              {reportTypes.map(({ type, label }) => <option key={type} value={type}>{label}</option>)}
            </Select>
          </Field>
          <Btn type="submit" kind={changed ? "fill" : "soft"} className="justify-self-start xl:mt-7.5">Show report</Btn>
        </form>
      </Card>

      <Loaded query={report} what="your report">
        {(data) => (
          <div data-print className={`grid gap-11 ${report.isPlaceholderData ? "opacity-60" : ""}`}>
            <h1 className="hidden text-3xl font-extrabold print:block">{data.vendorName}: {formatDateRange(data.period.from, data.period.to)}</h1>
            <ReportView report={data} />
          </div>
        )}
      </Loaded>
    </Page>
  );
}

function ReportView({ report }: { report: Report }) {
  const { authorizedBookings, openRefundRequests } = report.excluded;
  const used = report.currencies.filter((c) => c.transactions.length > 0);
  const { codes } = useCurrencyChoice(); // the backend also lists dollars for a business that never sold in them
  const unused = report.currencies.filter((c) => c.transactions.length === 0 && (!LIVE || codes.includes(c.currency)));
  const period = formatDateRange(report.period.from, report.period.to);

  return (
    <>
      {report.type === "REFUNDS_DISPUTES" && (
        <Group title="Refunds and disputes opened in these dates">
          {report.cases.length === 0 ? (
            <p className="text-(--soft)">None. Nobody asked for money back.</p>
          ) : (
            <div className="k-card flush">
              <Table
                label="Refunds and disputes"
                rows={report.cases}
                keyOf={(c) => c.reference}
                columns={[
                  { head: "Guest", cell: (c) => <><b>{c.guestName}</b><small>{c.bookingReference}</small></> },
                  { head: "What happened", cell: (c) => caseStatus[c.status] },
                  { head: "Amount", end: true, cell: (c) => <b>{formatMoney(c.amount, c.currency)}</b> },
                ]}
              />
            </div>
          )}
        </Group>
      )}
      {used.length === 0 && (
        <Empty mood="waiting" title="No payments in these dates">Try a wider range, or another currency.</Empty>
      )}
      {used.map(({ currency, summary: s, transactions }) => {
        const m = (n: number) => formatMoney(n, currency);
        return (
          <section key={currency} aria-label={currencyName[currency]} className="grid gap-8">
            <div>
              <p className="font-display text-[clamp(44px,6.4vw,76px)] leading-[0.95] font-extrabold tracking-[-0.055em] tabular-nums">{m(s.availableNet)}</p>
              <p className="mt-4 text-lg">Yours from {s.capturedBookings} {s.capturedBookings === 1 ? "booking" : "bookings"}, {period}.</p>
            </div>
            <Split
              aside={
                <Group title="How it adds up">
                  <Lines
                    rows={[
                      { label: "Guests paid", value: m(s.grossValue) },
                      { label: `BRDRS fee${report.feeRatePercent ? ` (${report.feeRatePercent}%)` : ""}`, value: m(-s.brdrsFee) },
                      ...(s.completedRefunds ? [{ label: "Refunds", value: m(-s.completedRefunds) }] : []),
                      ...(s.disputedNetHeld ? [{ label: "Kept aside for disputes", value: m(-s.disputedNetHeld) }] : []),
                    ]}
                    total={{ label: "Yours", value: m(s.availableNet) }}
                  />
                  <div className="mt-5 grid gap-3 text-[15px] leading-relaxed text-(--soft)">
                    <p>{report.note}</p>
                    {openRefundRequests.length > 0 && <p>{listed(openRefundRequests)} still waiting for your answer, so not taken off yet.</p>}
                    {authorizedBookings.length > 0 && <p>{listed(authorizedBookings)} left out until you accept.</p>}
                    <p>{report.feeNote}</p>
                  </div>
                </Group>
              }
            >
              <Group title={used.length > 1 ? `Bookings in ${currencyName[currency]}` : "Bookings"} note="By the day the guest paid.">
                <div className="k-card flush">
                  <Table
                    label={`Bookings in ${currencyName[currency]}`}
                    rows={transactions}
                    keyOf={(t) => t.transactionReference}
                    columns={[
                      { head: "Booking", cell: (t) => <><b>{t.guestName}</b><small>{t.bookingReference}{t.adjustment !== "None" && `. ${t.adjustment}`}</small></> },
                      { head: "Guest paid", end: true, cell: (t) => <span>{m(t.gross)}{!!t.refunded && <small>{m(t.refunded)} refunded</small>}</span> },
                      { head: "BRDRS fee", end: true, cell: (t) => m(t.fee) },
                      { head: "After the fee", end: true, cell: (t) => <b>{m(t.net)}</b> },
                    ]}
                  />
                </div>
              </Group>
            </Split>
          </section>
        );
      })}
      {used.length > 0 && unused.length > 0 && <p className="text-(--soft)">Nothing in {unused.map((c) => currencyName[c.currency]).join(" or ")} in these dates.</p>}

      {report.type === "TRANSACTIONS_PAYOUTS" && report.payouts.length > 0 && (
        <Group title="Payouts in these dates">
          <div className="k-card flush">
            <Table
              label="Payouts"
              rows={report.payouts}
              keyOf={(p) => p.reference}
              columns={[
                { head: "Payout", cell: (p) => <><b>{p.reference}</b><small>{formatDateRange(p.periodStart, p.periodEnd)}</small></> },
                { head: "Status", cell: (p) => payoutStatusLabel[p.status] },
                { head: "Amount", end: true, cell: (p) => <b>{formatMoney(p.netAmount, p.currency)}</b> },
              ]}
            />
          </div>
        </Group>
      )}
    </>
  );
}

// The report lists statuses without labels.
const caseStatus: Record<Report["cases"][number]["status"], string> = {
  REQUESTED: "Refund waiting for your answer",
  RESPONSE_DUE: "Dispute waiting for your side",
  UNDER_REVIEW: "Dispute being looked at",
  REFUNDED: "Refunded",
  DECLINED: "Refund declined",
  ACCEPTED: "You refunded a dispute",
  WON: "Dispute settled for you",
  LOST: "Dispute settled for the guest",
};

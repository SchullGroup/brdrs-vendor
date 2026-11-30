"use client";

import { useState } from "react";
import { Download, Info } from "lucide-react";
import { Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import {
  currencies,
  useExportReport,
  useReport,
  type Currency,
  type Report,
  type ReportParams,
  type ReportType,
} from "@/lib/api/payments";
import { formatDateRange } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted";

const currencyName: Record<Currency, string> = {
  NGN: "Nigerian naira",
  USD: "US dollar",
  GBP: "British pound",
  EUR: "Euro",
};

const reportTypes: { type: ReportType; label: string }[] = [
  { type: "TRANSACTIONS_PAYOUTS", label: "Transactions & payouts" },
  { type: "TRANSACTIONS", label: "Transactions" },
  { type: "REFUNDS_DISPUTES", label: "Refunds & disputes" },
];

type Filters = { from: string; to: string; currency: Currency | "all"; type: ReportType };

// NGN 1,200 · USD 0.00
const amount = (n: number, currency: Currency) =>
  n.toLocaleString("en-US", { minimumFractionDigits: currency === "NGN" ? 0 : 2, maximumFractionDigits: 2 });
const money = (n: number, currency: Currency) => `${currency} ${amount(n, currency)}`;

// ["RF-201"] → "RF-201 is"; ["SK-1048", "SK-1051"] → "SK-1048 and SK-1051 are"
const listed = (ids: string[]) =>
  `${ids.length > 1 ? `${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}` : ids[0]} ${ids.length > 1 ? "are" : "is"}`;

export function FinancialReports() {
  const me = useMe();
  const branch = useCurrentBranch();
  // This month so far.
  const [draft, setDraft] = useState<Filters>(() => ({
    from: `${me.today.slice(0, 8)}01`,
    to: me.today,
    currency: "all",
    type: "TRANSACTIONS_PAYOUTS",
  }));
  const [generated, setGenerated] = useState(draft);
  const [error, setError] = useState<string | null>(null);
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
    if (!draft.from || !draft.to) return setError("Choose both dates.");
    if (draft.from > draft.to) return setError("The start date must be on or before the end date.");
    setError(null);
    setGenerated(draft);
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Financial Reports</h1>
        <button
          type="submit"
          form="report-period"
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          Generate report
        </button>
      </div>

      <form id="report-period" onSubmit={generate} noValidate className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Report period</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Field id="report-from" label="From" error={error ?? undefined}>
            <input
              {...control("report-from", error ?? undefined)}
              type="date"
              className={inputClass}
              value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </Field>
          <Field id="report-to" label="To">
            <input
              id="report-to"
              type="date"
              aria-invalid={error ? true : undefined}
              className={inputClass}
              value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            />
          </Field>
          <Field id="report-currency" label="Currency">
            <Select
              id="report-currency"
              value={draft.currency}
              onChange={(e) => setDraft({ ...draft, currency: e.target.value as Filters["currency"] })}
            >
              <option value="all">All · Separate totals</option>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c} · {currencyName[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="report-type" label="Report type">
            <Select
              id="report-type"
              value={draft.type}
              onChange={(e) => setDraft({ ...draft, type: e.target.value as ReportType })}
            >
              {reportTypes.map(({ type, label }) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {changed && <p className="mt-4 text-sm text-muted">Generate the report to apply these changes.</p>}
      </form>

      {report.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(report.error, "We couldn't generate the report.")}</p>
          <button type="button" onClick={() => report.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !report.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Generating report…
        </p>
      ) : (
        <>
          <ReportView report={report.data} allCurrencies={generated.currency === "all"} />
          {exportCsv.error && (
            <p role="alert" className="mt-5 text-sm text-red-600">
              {errorMessage(exportCsv.error, "We couldn't download the report. Try again.")}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={exportCsv.isPending}
              onClick={() => exportCsv.mutate(params)}
              className={`flex items-center gap-2 ${buttonClass}`}
            >
              <Download className="size-4" aria-hidden />
              {exportCsv.isPending ? "Downloading…" : "Download CSV"}
            </button>
            {/* Disabled until BRDRS issues PDF reports. */}
            <button
              type="button"
              disabled
              className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="size-4" aria-hidden />
              Download PDF
            </button>
          </div>
        </>
      )}
    </>
  );
}

function ReportView({ report, allCurrencies }: { report: Report; allCurrencies: boolean }) {
  const { authorizedBookings, openRefundRequests } = report.excluded;
  const withRows = report.currencies.filter((c) => c.transactions.length > 0);

  return (
    <>
      {allCurrencies && (
        <p className="mt-6 flex gap-3 rounded-md bg-brand-soft p-4 text-[15px]">
          <Info className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          {report.note}
        </p>
      )}

      <div className={`mt-6 grid items-start gap-5 ${report.currencies.length > 1 ? "md:grid-cols-2" : ""}`}>
        {report.currencies.map(({ currency, summary: s }) => {
          const m = (n: number) => money(n, currency);
          return (
            <section key={currency} className={card}>
              <h2 className="text-lg font-semibold">
                {currency} · {currencyName[currency]}
              </h2>
              <div className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Captured bookings: {s.capturedBookings}</p>
                <p>Gross value: {m(s.grossValue)}</p>
                <p>
                  BRDRS fee · {report.feeRatePercent}%: {m(s.brdrsFee)}
                </p>
                <p>Net before adjustments: {m(s.netBeforeAdjustments)}</p>
                <p>Completed refunds: {m(s.completedRefunds)}</p>
                <p>Disputed net held: {m(s.disputedNetHeld)}</p>
                <p className="font-semibold">Available net: {m(s.availableNet)}</p>
              </div>
            </section>
          );
        })}
      </div>

      {withRows.length === 0 ? (
        <p className={`mt-6 text-[15px] text-muted ${card}`}>No captured payments in this period.</p>
      ) : (
        withRows.map(({ currency, transactions }) => (
          <section key={currency} className={`mt-6 ${card}`}>
            <h2 className="text-lg font-semibold">Included {currency} transactions</h2>
            <Table
              head={["Booking", "Gross", "Fee*", "Net", "Adjustment"]}
              rows={transactions.map((t) => ({
                key: t.transactionReference,
                title: `${t.bookingReference} · ${t.guestName}`,
                cells: [amount(t.gross, currency), amount(t.fee, currency), amount(t.net, currency)],
                last: t.adjustment,
              }))}
            />
            <p className="mt-4 text-[13px] text-muted">
              {currency} amounts only. Payments are dated by capture.{" "}
              {openRefundRequests.length > 0 && `${listed(openRefundRequests)} requested, not completed. `}
              {authorizedBookings.length > 0 && `${listed(authorizedBookings)} authorized and excluded. `}*
              {report.feeNote}
            </p>
          </section>
        ))
      )}

      {report.type === "TRANSACTIONS_PAYOUTS" && (
        <section className={`mt-6 ${card}`}>
          <h2 className="text-lg font-semibold">Payouts in this period</h2>
          {report.payouts.length === 0 ? (
            <p className="mt-5 text-[15px] text-muted">No payout periods end in these dates.</p>
          ) : (
            <Table
              head={["Payout", "Booking period", "Net amount", "Status"]}
              rows={report.payouts.map((p) => ({
                key: p.reference,
                title: p.reference,
                cells: [formatDateRange(p.periodStart, p.periodEnd), money(p.netAmount, p.currency)],
                last: payoutStatusLabel[p.status],
              }))}
            />
          )}
        </section>
      )}

      {report.type === "REFUNDS_DISPUTES" && (
        <section className={`mt-6 ${card}`}>
          <h2 className="text-lg font-semibold">Refunds &amp; disputes opened in this period</h2>
          {report.cases.length === 0 ? (
            <p className="mt-5 text-[15px] text-muted">No refund requests or disputes.</p>
          ) : (
            <Table
              head={["Case / booking", "Customer", "Amount", "Status"]}
              rows={report.cases.map((c) => ({
                key: c.reference,
                title: `${c.reference} · ${c.bookingReference}`,
                cells: [c.guestName, money(c.amount, c.currency)],
                last: caseStatus[c.status],
              }))}
            />
          )}
        </section>
      )}
    </>
  );
}

// The report lists statuses without labels; these follow the backend's own (vendorCaseService).
const caseStatus: Record<Report["cases"][number]["status"], string> = {
  REQUESTED: "Refund requested",
  RESPONSE_DUE: "Response due",
  UNDER_REVIEW: "Under review",
  REFUNDED: "Refunded",
  DECLINED: "Declined",
  ACCEPTED: "Dispute accepted",
  WON: "Dispute won",
  LOST: "Dispute lost",
};

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
// The middle columns have no header on a card, so each says what it is.
const cardLabel = "block text-[13px] text-muted md:hidden";

// A title column, the values, and a last column that gets its own line on a card.
function Table({
  head,
  rows,
}: {
  head: string[];
  rows: { key: string; title: string; cells: string[]; last: string }[];
}) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            {head.map((h) => (
              <th key={h} className={headCell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {rows.map((r) => (
            <tr
              key={r.key}
              className="grid grid-cols-3 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
            >
              <td className={`col-span-3 font-medium md:font-normal ${cell}`}>{r.title}</td>
              {r.cells.map((value, i) => (
                <td key={i} className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>{head[i + 1]}</span>
                  {value}
                </td>
              ))}
              <td className={`col-span-3 text-sm md:text-[15px] ${cell}`}>
                <span className={cardLabel}>{head.at(-1)}</span>
                {r.last}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

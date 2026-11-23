"use client";

import { useState } from "react";
import { Download, Info } from "lucide-react";
import { total } from "@/components/bookings/booking-details";
import { Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { downloadCsv } from "@/lib/csv";
import { formatMoney, lagosDay } from "@/lib/format";
import { currencyLabel } from "@/lib/labels";
import { refundedAmount, settlement } from "@/lib/payments";
import {
  currencies,
  illustrativeFeePercent,
  lagosDate,
  useVendorStore,
  type Booking,
  type Currency,
  type PaymentCase,
} from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

type Filters = { from: string; to: string; currency: Currency | "all" };

// A row's payment is dated as in Transactions: when the guest's payment was authorized.
const dated = (b: Booking) => b.requestedAt;

// NGN 1,200 · USD 0.00
const money = (amount: number, currency: Currency) =>
  currency === "NGN"
    ? formatMoney(amount)
    : `USD ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ["RF-201"] → "RF-201 is"; ["SK-1048", "SK-1051"] → "SK-1048 and SK-1051 are"
const listed = (ids: string[]) =>
  `${ids.length > 1 ? `${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}` : ids[0]} ${ids.length > 1 ? "are" : "is"}`;

type Line = { booking: Booking; gross: number; fee: number; net: number; refunded: number; held: number; adjustment: string };

// A captured (or disputed) payment's figures. Net is before adjustments; refunds and held net come off afterwards.
function lineFor(booking: Booking, cases: PaymentCase[]): Line {
  const gross = total(booking);
  const refunded = refundedAmount(booking.id, gross, cases);
  const { fee, net } = settlement(gross, booking.payment, refunded);
  const notes = booking.payment === "disputed" ? ["Disputed net held"] : [];
  for (const c of cases.filter((c) => c.bookingId === booking.id)) {
    if (c.status === "requested") notes.push("Refund requested");
    if (c.kind === "refund" && c.status === "refunded") notes.push(`Refunded ${c.amount.toLocaleString("en-US")}`);
    if (c.status === "accepted") notes.push("Dispute accepted");
  }
  return {
    booking,
    gross,
    fee: fee!,
    net: gross - fee!,
    refunded,
    held: booking.payment === "disputed" ? net! : 0,
    adjustment: notes.join(" · ") || "None",
  };
}

function totals(lines: Line[]) {
  const sum = (key: "gross" | "fee" | "refunded" | "held") => lines.reduce((s, l) => s + l[key], 0);
  const net = sum("gross") - sum("fee");
  return { gross: sum("gross"), fee: sum("fee"), net, refunded: sum("refunded"), held: sum("held"), available: net - sum("refunded") - sum("held") };
}

export function FinancialReports() {
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const bookings = useVendorStore((s) => s.bookings);
  const cases = useVendorStore((s) => s.paymentCases);
  // This month so far.
  const [draft, setDraft] = useState<Filters>(() => ({ from: `${lagosDate(0).slice(0, 8)}01`, to: lagosDate(0), currency: "all" }));
  const [report, setReport] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const changed = draft.from !== report.from || draft.to !== report.to || draft.currency !== report.currency;

  const inPeriod = bookings
    .filter((b) => b.branchId === branchId)
    .filter((b) => report.from <= lagosDay(dated(b)) && lagosDay(dated(b)) <= report.to)
    .sort((a, b) => dated(b).localeCompare(dated(a)));
  const lines = inPeriod.filter((b) => b.payment === "captured" || b.payment === "disputed").map((b) => lineFor(b, cases));
  const requestedRefunds = cases
    .filter((c) => c.status === "requested" && lines.some((l) => l.booking.id === c.bookingId))
    .map((c) => c.id);
  const authorized = inPeriod.filter((b) => b.payment === "authorized").map((b) => b.id);
  const shown = report.currency === "all" ? currencies : [report.currency];
  // Every booking is paid in naira, so there are no USD payments yet.
  const linesIn = (currency: Currency) => (currency === "NGN" ? lines : []);
  const tables = shown.filter((c) => linesIn(c).length > 0);

  function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.from || !draft.to) return setError("Choose both dates.");
    if (draft.from > draft.to) return setError("The start date must be on or before the end date.");
    setError(null);
    setReport(draft);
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
                  {c} · {currencyLabel[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="report-type" label="Report type">
            {/* The only report until BRDRS defines others. */}
            <Select id="report-type" defaultValue="transactions">
              <option value="transactions">Transactions &amp; payouts</option>
            </Select>
          </Field>
        </div>
        {changed && <p className="mt-4 text-sm text-muted">Generate the report to apply these changes.</p>}
      </form>

      {report.currency === "all" && (
        <p className="mt-6 flex gap-3 rounded-md bg-brand-soft p-4 text-[15px]">
          <Info className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          Totals stay separate by currency. No exchange rate or combined NGN + USD total is applied.
        </p>
      )}

      <div className={`mt-6 grid items-start gap-5 ${shown.length > 1 ? "md:grid-cols-2" : ""}`}>
        {shown.map((currency) => {
          const t = totals(linesIn(currency));
          const m = (n: number) => money(n, currency);
          return (
            <section key={currency} className={card}>
              <h2 className="text-lg font-semibold">
                {currency} · {currencyLabel[currency]}
              </h2>
              <div className="mt-5 flex flex-col gap-4 text-[15px]">
                <p>Captured bookings: {linesIn(currency).length}</p>
                <p>Gross value: {m(t.gross)}</p>
                <p>
                  BRDRS fee · Illustrative {illustrativeFeePercent}%: {m(t.fee)}
                </p>
                <p>Net before adjustments: {m(t.net)}</p>
                <p>Completed refunds: {m(t.refunded)}</p>
                <p>Disputed net held: {m(t.held)}</p>
                <p className="font-semibold">Available net: {m(t.available)}</p>
              </div>
            </section>
          );
        })}
      </div>

      {tables.length === 0 ? (
        <p className={`mt-6 text-[15px] text-muted ${card}`}>No captured payments in this period.</p>
      ) : (
        tables.map((currency) => (
          <section key={currency} className={`mt-6 ${card}`}>
            <h2 className="text-lg font-semibold">Included {currency} transactions</h2>
            <LinesTable lines={linesIn(currency)} />
            <p className="mt-4 text-[13px] text-muted">
              {currency} amounts only.{" "}
              {requestedRefunds.length > 0 && `${listed(requestedRefunds)} requested, not completed. `}
              {authorized.length > 0 && `${listed(authorized)} authorized and excluded. `}*Sample {illustrativeFeePercent}%
              fee, not BRDRS policy.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => exportCsv(linesIn(currency), currency, report)}
                className={`flex items-center gap-2 ${buttonClass}`}
              >
                <Download className="size-4" aria-hidden />
                Download CSV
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
          </section>
        ))
      )}
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
// The amount columns have no header on a card, so each says what it is.
const cardLabel = "block text-[13px] text-muted md:hidden";
const amount = (n: number) => n.toLocaleString("en-US");

function LinesTable({ lines }: { lines: Line[] }) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            <th className={headCell}>Booking</th>
            <th className={headCell}>Gross</th>
            <th className={headCell}>Fee*</th>
            <th className={headCell}>Net</th>
            <th className={headCell}>Adjustment</th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {lines.map((l) => (
            <tr
              key={l.booking.id}
              className="grid grid-cols-3 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
            >
              <td className={`col-span-3 font-medium md:font-normal ${cell}`}>
                {l.booking.id} · {l.booking.name}
              </td>
              <td className={`whitespace-nowrap ${cell}`}>
                <span className={cardLabel}>Gross</span>
                {amount(l.gross)}
              </td>
              <td className={`whitespace-nowrap ${cell}`}>
                <span className={cardLabel}>Fee*</span>
                {amount(l.fee)}
              </td>
              <td className={`whitespace-nowrap ${cell}`}>
                <span className={cardLabel}>Net</span>
                {amount(l.net)}
              </td>
              <td className={`col-span-3 text-sm md:text-[15px] ${l.adjustment === "None" ? "text-muted md:text-ink" : ""} ${cell}`}>
                <span className={cardLabel}>Adjustment</span>
                {l.adjustment}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function exportCsv(lines: Line[], currency: Currency, { from, to }: Filters) {
  const header = [
    "Booking",
    "Customer",
    "Date",
    `Gross (${currency})`,
    `Illustrative BRDRS fee (${currency})`,
    `Net before adjustments (${currency})`,
    `Refunded (${currency})`,
    `Held while disputed (${currency})`,
    "Adjustment",
  ];
  const rows = lines.map((l) => [
    l.booking.id,
    l.booking.name,
    lagosDay(dated(l.booking)),
    l.gross,
    l.fee,
    l.net,
    l.refunded,
    l.held,
    l.adjustment,
  ]);
  downloadCsv(`report-${currency}-${from}-to-${to}.csv`, header, rows);
}

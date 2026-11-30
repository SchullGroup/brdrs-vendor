"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, Search } from "lucide-react";
import { total } from "@/lib/bookings";
import { bookingHref } from "@/components/bookings/status";
import { formatDate, formatDateRange, formatMoney, formatTime, lagosDay } from "@/lib/format";
import { paymentMethodLabel, paymentStatusLabel, payoutStatusLabel } from "@/lib/labels";
import { downloadCsv } from "@/lib/csv";
import { payoutFor, refundedAmount, settlement, transactionId } from "@/lib/payments";
import {
  illustrativeFeePercent,
  lagosDate,
  useVendorStore,
  type Booking,
  type PaymentCase,
  type PaymentStatus,
  type Payout,
} from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const chipClass = "h-10 appearance-none rounded-md border border-line bg-white pr-9 pl-4 text-[15px] font-medium";

const paymentTextClass: Record<PaymentStatus, string> = {
  captured: "text-success",
  authorized: "text-brand",
  disputed: "text-warning",
  released: "text-muted",
};

const statuses = Object.keys(paymentStatusLabel) as PaymentStatus[];

// Days back from today, including today. null = all dates.
type Period = 7 | 30 | null;
const periods: Period[] = [7, 30, null];
const periodStart = (days: number) => lagosDate(1 - days);

// A transaction is dated when the guest's payment was authorized: when they sent the request.
const dated = (b: Booking) => b.requestedAt;

const withWat = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)} WAT`;

export function Transactions() {
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const all = useVendorStore((s) => s.bookings);
  const payouts = useVendorStore((s) => s.payouts);
  const cases = useVendorStore((s) => s.paymentCases);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>(7);
  const [status, setStatus] = useState<PaymentStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const q = query.trim().toLowerCase();
  const rows = all
    .filter((b) => b.branchId === branchId)
    .filter((b) => period === null || lagosDay(dated(b)) >= periodStart(period))
    .filter((b) => status === "all" || b.payment === status)
    .filter((b) => !q || [b.id, transactionId(b), b.name].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => dated(b).localeCompare(dated(a)));
  // The selection falls back to the first row when it's filtered out.
  const selected = rows.find((b) => b.id === selectedId) ?? rows[0];
  const filtered = q !== "" || status !== "all";

  function select(id: string) {
    setSelectedId(id);
    // Below the table, the details can be off screen.
    detailsRef.current?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Transactions</h1>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => exportCsv(rows, cases)}
          className={`flex items-center gap-2 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}
        >
          <Download className="size-4" aria-hidden />
          Export CSV
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            aria-label="Search booking or transaction"
            placeholder="Search booking or transaction"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-line bg-white pr-3 pl-9 text-[15px]"
          />
        </div>
        <div className="relative">
          <select
            aria-label="Date"
            value={period ?? "all"}
            onChange={(e) => setPeriod(e.target.value === "all" ? null : (Number(e.target.value) as Period))}
            className={chipClass}
          >
            {periods.map((p) => (
              <option key={p ?? "all"} value={p ?? "all"}>
                {p === null ? "All dates" : formatDateRange(periodStart(p), lagosDate(0))}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </div>
        {/* Every booking is paid in naira, so the currency is a label, not a control. */}
        <p className="flex h-10 items-center rounded-md bg-subtle px-4 text-[15px] font-medium">Currency: NGN</p>
        <div className="relative">
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PaymentStatus | "all")}
            className={chipClass}
          >
            <option value="all">Status: All</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                Status: {paymentStatusLabel[s]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </div>
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Booking transactions</h2>
        {rows.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
            {filtered ? "No transactions match your search." : "No transactions in this period."}
          </p>
        ) : (
          <TransactionsTable rows={rows} cases={cases} selectedId={selected?.id} onSelect={select} />
        )}
        <p className="mt-4 text-[13px] text-muted">
          *Illustrative {illustrativeFeePercent}% fee for this sample, not a stated BRDRS commission policy. Authorized
          payments have no fee or net payout yet. Refunds revise the fee and net.
        </p>
      </section>

      {selected && <SelectedTransaction ref={detailsRef} booking={selected} payouts={payouts} cases={cases} />}
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
// The amount columns have no header on a card, so each says what it is.
const cardLabel = "block text-[13px] text-muted md:hidden";

function TransactionsTable({
  rows,
  cases,
  selectedId,
  onSelect,
}: {
  rows: Booking[];
  cases: PaymentCase[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            <th className={headCell}>Transaction / booking</th>
            <th className={headCell}>Date</th>
            <th className={headCell}>Gross</th>
            <th className={headCell}>BRDRS fee*</th>
            <th className={headCell}>Net</th>
            <th className={headCell}>Status</th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {rows.map((b) => {
            const gross = total(b);
            const { fee, net } = settlement(gross, b.payment, refundedAmount(b.id, gross, cases));
            const isSelected = b.id === selectedId;
            return (
              <tr
                key={b.id}
                className={`relative grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 ${
                  isSelected ? "border-brand bg-brand-soft md:border-line" : "border-line hover:bg-subtle"
                }`}
              >
                <td className={`col-span-2 ${cell}`}>
                  {/* The button covers the whole row, so any part of it selects the transaction. */}
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelect(b.id)}
                    className="text-left font-medium after:absolute after:inset-0 md:font-normal"
                  >
                    <span className="whitespace-nowrap">
                      {transactionId(b)} · {b.id}
                    </span>
                    <span className="block">{b.name}</span>
                  </button>
                </td>
                <td className={`col-span-2 whitespace-nowrap ${cell}`}>{formatDate(dated(b))}</td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>Gross</span>
                  {formatMoney(gross)}
                </td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>BRDRS fee*</span>
                  {fee === null ? "—" : formatMoney(fee)}
                </td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>Net</span>
                  {net === null ? "—" : formatMoney(net)}
                </td>
                <td className={`self-end text-right text-sm md:text-left ${paymentTextClass[b.payment]} ${cell}`}>
                  {paymentStatusLabel[b.payment]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SelectedTransaction({
  ref,
  booking,
  payouts,
  cases,
}: {
  ref: React.Ref<HTMLElement>;
  booking: Booking;
  payouts: Payout[];
  cases: PaymentCase[];
}) {
  const gross = total(booking);
  const refunded = refundedAmount(booking.id, gross, cases);
  const { fee, net } = settlement(gross, booking.payment, refunded);
  const payout = payoutFor(booking, payouts);

  const batch =
    booking.payment === "captured"
      ? payout
        ? `${payout.id} · ${payoutStatusLabel[payout.status]}`
        : "Not in a batch yet"
      : booking.payment === "disputed"
        ? "Held while disputed"
        : "—";

  return (
    <section ref={ref} className={`mt-6 scroll-mt-6 ${card}`}>
      <h2 className="text-lg font-semibold">Selected transaction · {transactionId(booking)}</h2>
      <div className="mt-5 grid gap-x-8 gap-y-4 text-[15px] md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <p className="font-semibold">
            {booking.name} · {booking.id}
          </p>
          {booking.items.map((item) => (
            <p key={item.name}>
              {item.name}: {item.quantity} × {formatMoney(item.unitPrice)}
            </p>
          ))}
          <p>Gross booking value: {formatMoney(gross)}</p>
          {refunded > 0 && <p>Refunded: {formatMoney(refunded)}</p>}
          <p>
            Illustrative fee · {illustrativeFeePercent}%: {fee === null ? "—" : formatMoney(fee)}
          </p>
          <p>Net payout: {net === null ? "—" : formatMoney(net)}</p>
        </div>
        <div className="flex flex-col gap-4">
          <p>Payment method: {paymentMethodLabel[booking.paymentMethod]} · NGN</p>
          {booking.payment === "authorized" ? (
            <p>
              Authorized: {withWat(booking.requestedAt)}
              <span className="mt-1 block text-sm text-muted">Captured only when the request is accepted.</span>
            </p>
          ) : (
            booking.decidedAt && (
              <p>
                {booking.payment === "released" ? "Released" : "Captured"}: {withWat(booking.decidedAt)}
              </p>
            )
          )}
          <p>Payout batch: {batch}</p>
          <div className="flex flex-wrap gap-3 md:mt-1">
            {/* Disabled until BRDRS issues receipts. */}
            <button type="button" disabled className={`${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}>
              Download receipt
            </button>
            {/* A mock id: this opens "Booking not found" until Transactions is moved to the API (slice 8). */}
            <Link href={bookingHref({ id: booking.id, type: booking.group ? "GROUP" : "INDIVIDUAL" })} className={buttonClass}>
              Open booking
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function exportCsv(rows: Booking[], cases: PaymentCase[]) {
  const header = [
    "Transaction",
    "Booking",
    "Customer",
    "Date",
    "Gross (NGN)",
    "Refunded (NGN)",
    "Illustrative BRDRS fee (NGN)",
    "Net (NGN)",
    "Status",
  ];
  const lines = rows.map((b) => {
    const gross = total(b);
    const refunded = refundedAmount(b.id, gross, cases);
    const { fee, net } = settlement(gross, b.payment, refunded);
    return [
      transactionId(b),
      b.id,
      b.name,
      lagosDay(dated(b)),
      gross,
      refunded,
      fee ?? "",
      net ?? "",
      paymentStatusLabel[b.payment],
    ];
  });
  downloadCsv(`transactions-${lagosDate(0)}.csv`, header, lines);
}

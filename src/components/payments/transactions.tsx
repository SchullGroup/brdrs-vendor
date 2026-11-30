"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, Search } from "lucide-react";
import { addDays, paymentStatusLabel, zoneLabel } from "@/components/bookings/status";
import type { PaymentStatus } from "@/lib/api/bookings";
import { errorMessage } from "@/lib/api/client";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import {
  currencies,
  useExportTransactions,
  useReceipt,
  useTransaction,
  useTransactions,
  type Currency,
  type Receipt,
  type Transaction,
  type TransactionDetail,
} from "@/lib/api/payments";
import { saveFile } from "@/lib/csv";
import { formatDateRange, formatMoney } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const chipClass = "h-10 appearance-none rounded-md border border-line bg-white pr-9 pl-4 text-[15px] font-medium";
const pagerButton =
  "rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const pageSize = 20;

const paymentTextClass: Record<PaymentStatus, string> = {
  AUTHORIZED: "text-brand",
  CAPTURED: "text-success",
  PARTIALLY_REFUNDED: "text-success",
  REFUNDED: "text-muted",
  DISPUTED: "text-warning",
  VOIDED: "text-muted",
};

const statuses = Object.keys(paymentStatusLabel) as PaymentStatus[];
// Days back from today, including today. The backend always lists a date range.
const periods = [7, 30];
// A receipt exists once the payment is captured.
const captured: PaymentStatus[] = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED", "DISPUTED"];

const money = (amount: number | null, currency: Currency) => (amount === null ? "—" : formatMoney(amount, currency));

// ISO date-time → "7 Oct 2026", or with time "7 Oct 2026 · 08:40 WAT", in the vendor's time zone.
function stamp(iso: string, timeZone: string, withTime = false) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    timeZone,
  }).formatToParts(new Date(iso));
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const date = `${p.day} ${p.month} ${p.year}`;
  return withTime ? `${date} · ${p.hour}:${p.minute} ${zoneLabel(timeZone)}` : date;
}

export function Transactions() {
  const me = useMe();
  const branch = useCurrentBranch();
  const timeZone = me.vendor.timezone;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState(7);
  const [currency, setCurrency] = useState<Currency>("NGN");
  const [status, setStatus] = useState<PaymentStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const exportCsv = useExportTransactions();

  // Search once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const filters = {
    branchId: branch?.id,
    from: addDays(me.today, 1 - period),
    to: me.today,
    currency,
    status: status === "all" ? undefined : status,
    search: search || undefined,
  };
  // Back to page 1 whenever what's listed changes.
  const filterKey = JSON.stringify(filters);
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const list = useTransactions({ ...filters, page, limit: pageSize });

  const rows = list.data?.transactions ?? [];
  const pagination = list.data?.pagination;
  // The selection falls back to the first row when it's filtered out.
  const selected = rows.find((t) => t.id === selectedId) ?? rows[0];
  const filtered = search !== "" || status !== "all";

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
          disabled={rows.length === 0 || exportCsv.isPending}
          onClick={() => exportCsv.mutate(filters)}
          className={`flex items-center gap-2 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}
        >
          <Download className="size-4" aria-hidden />
          {exportCsv.isPending ? "Exporting…" : "Export CSV"}
        </button>
      </div>
      {exportCsv.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(exportCsv.error, "We couldn't export the transactions. Try again.")}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            aria-label="Search booking, transaction or guest"
            placeholder="Search booking or transaction"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-line bg-white pr-3 pl-9 text-[15px]"
          />
        </div>
        <Chip label="Date" value={period} onChange={(v) => setPeriod(Number(v))}>
          {periods.map((p) => (
            <option key={p} value={p}>
              {formatDateRange(addDays(me.today, 1 - p), me.today)}
            </option>
          ))}
        </Chip>
        <Chip label="Currency" value={currency} onChange={(v) => setCurrency(v as Currency)}>
          {currencies.map((c) => (
            <option key={c} value={c}>
              Currency: {c}
            </option>
          ))}
        </Chip>
        <Chip label="Status" value={status} onChange={(v) => setStatus(v as PaymentStatus | "all")}>
          <option value="all">Status: All</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              Status: {paymentStatusLabel[s]}
            </option>
          ))}
        </Chip>
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Booking transactions</h2>
        {list.isError ? (
          <div role="alert" className="mt-5">
            <p className="text-[15px]">{errorMessage(list.error, "We couldn't load your transactions.")}</p>
            <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
              Try again
            </button>
          </div>
        ) : !list.data ? (
          <p role="status" className="mt-5 text-[15px] text-muted">
            Loading transactions…
          </p>
        ) : rows.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
            {filtered ? "No transactions match your search." : "No transactions in this period."}
          </p>
        ) : (
          <TransactionsTable rows={rows} timeZone={timeZone} selectedId={selected?.id} onSelect={select} />
        )}

        {pagination && pagination.totalPages > 1 && (
          <nav aria-label="Transactions pages" className="mt-5 flex items-center justify-end gap-3">
            <p className="text-[15px] text-muted">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPaging({ key: filterKey, page: page - 1 })}
              className={pagerButton}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPaging({ key: filterKey, page: page + 1 })}
              className={pagerButton}
            >
              Next
            </button>
          </nav>
        )}
        {list.data && <p className="mt-4 text-[13px] text-muted">*{list.data.feeNote}</p>}
      </section>

      {selected && <SelectedTransaction ref={detailsRef} id={selected.id} reference={selected.reference} />}
    </>
  );
}

function Chip({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={chipClass}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
// The amount columns have no header on a card, so each says what it is.
const cardLabel = "block text-[13px] text-muted md:hidden";

function TransactionsTable({
  rows,
  timeZone,
  selectedId,
  onSelect,
}: {
  rows: Transaction[];
  timeZone: string;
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
          {rows.map((t) => {
            const isSelected = t.id === selectedId;
            return (
              <tr
                key={t.id}
                className={`relative grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 ${
                  isSelected ? "border-brand bg-brand-soft md:border-line" : "border-line hover:bg-subtle"
                }`}
              >
                <td className={`col-span-2 ${cell}`}>
                  {/* The button covers the whole row, so any part of it selects the transaction. */}
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelect(t.id)}
                    className="text-left font-medium after:absolute after:inset-0 md:font-normal"
                  >
                    <span className="whitespace-nowrap">
                      {t.reference} · {t.bookingReference}
                    </span>
                    <span className="block">{t.guestName}</span>
                  </button>
                </td>
                <td className={`col-span-2 whitespace-nowrap ${cell}`}>{stamp(t.date, timeZone)}</td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>Gross</span>
                  {money(t.gross, t.currency)}
                </td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>BRDRS fee*</span>
                  {money(t.fee, t.currency)}
                </td>
                <td className={`whitespace-nowrap ${cell}`}>
                  <span className={cardLabel}>Net</span>
                  {money(t.net, t.currency)}
                </td>
                <td className={`self-end text-right text-sm md:text-left ${paymentTextClass[t.status]} ${cell}`}>
                  {paymentStatusLabel[t.status]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SelectedTransaction({ ref, id, reference }: { ref: React.Ref<HTMLElement>; id: string; reference: string }) {
  const detail = useTransaction(id);

  return (
    <section ref={ref} className={`mt-6 scroll-mt-6 ${card}`}>
      <h2 className="text-lg font-semibold">Selected transaction · {reference}</h2>
      {detail.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(detail.error, "We couldn't load this transaction.")}</p>
          <button type="button" onClick={() => detail.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !detail.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading transaction…
        </p>
      ) : (
        <TransactionDetails t={detail.data} />
      )}
    </section>
  );
}

function TransactionDetails({ t }: { t: TransactionDetail }) {
  const receipt = useReceipt();
  const batch = t.payout
    ? `${t.payout.reference} · ${payoutStatusLabel[t.payout.status]}`
    : t.status === "DISPUTED"
      ? "Held while disputed"
      : t.status === "CAPTURED" || t.status === "PARTIALLY_REFUNDED"
        ? "Not in a batch yet"
        : "—";

  return (
    <div className="mt-5 grid gap-x-8 gap-y-4 text-[15px] md:grid-cols-2">
      <div className="flex flex-col gap-4">
        <p className="font-semibold">
          {t.guestName} · {t.bookingReference}
        </p>
        {t.items.map((item) => (
          <p key={item.name}>{item.line}</p>
        ))}
        <p>Gross booking value: {money(t.gross, t.currency)}</p>
        {t.refunded > 0 && <p>Refunded: {money(t.refunded, t.currency)}</p>}
        <p>
          BRDRS fee · {t.feeRatePercent}%: {money(t.fee, t.currency)}
        </p>
        <p>Net payout: {money(t.net, t.currency)}</p>
        {t.held > 0 && <p>Held while disputed: {money(t.held, t.currency)}</p>}
      </div>
      <div className="flex flex-col gap-4">
        <p>
          Payment method: {t.paymentMethod} · {t.currency}
        </p>
        {t.capturedAt ? (
          <p>Captured: {stamp(t.capturedAt, t.timezone, true)}</p>
        ) : t.voidedAt ? (
          <p>Released: {stamp(t.voidedAt, t.timezone, true)}</p>
        ) : (
          <p>
            Authorized: {stamp(t.authorizedAt, t.timezone, true)}
            <span className="mt-1 block text-sm text-muted">Captured only when the request is accepted.</span>
          </p>
        )}
        <p>Payout batch: {batch}</p>
        <div className="flex flex-wrap gap-3 md:mt-1">
          <button
            type="button"
            disabled={!captured.includes(t.status) || receipt.isPending}
            onClick={() =>
              receipt.mutate(t.id, {
                onSuccess: (r) => saveFile(`receipt-${r.receiptNumber}.html`, receiptHtml(r, t.timezone), "text/html"),
              })
            }
            className={`${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}
          >
            {receipt.isPending ? "Preparing…" : "Download receipt"}
          </button>
          <Link href={`/bookings/details?id=${t.bookingId}`} className={buttonClass}>
            Open booking
          </Link>
        </div>
        {receipt.error && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(receipt.error, "We couldn't prepare the receipt. Try again.")}
          </p>
        )}
      </div>
    </div>
  );
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// BRDRS sends the receipt's data, not a file, so the portal writes it as a page to open or print.
function receiptHtml(r: Receipt, timeZone: string) {
  const rows: [string, string][] = [
    ["Receipt", r.receiptNumber],
    ["Booking", r.bookingReference],
    ["Guest", r.guest.name],
    ["Paid", stamp(r.capturedAt, timeZone, true)],
    ["Payment method", `${r.paymentMethod} · ${r.currency}`],
    ...r.items.map((i): [string, string] => [i.line, money(i.total, r.currency)]),
    ["Gross booking value", money(r.gross, r.currency)],
    ...(r.refunded > 0 ? [["Refunded", money(r.refunded, r.currency)] as [string, string]] : []),
    ["BRDRS fee", money(r.fee, r.currency)],
    ["Net payout", money(r.net, r.currency)],
  ];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt ${escapeHtml(r.receiptNumber)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px}td{padding:6px 0;vertical-align:top}td+td{text-align:right;padding-left:24px}</style>
</head><body><h1>${escapeHtml(r.vendorName)}</h1><table>${rows
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table></body></html>`;
}

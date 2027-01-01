"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { addDays, paymentStatusLabel, paymentTone, zoneLabel } from "@/components/bookings/status";
import { Failed, Loaded, Pager, PillSelect } from "@/components/parts";
import { Btn, Empty, Lines, Page, SearchBox, Sheet, Stats, Status, Table } from "@/kit/kit";
import type { PaymentStatus } from "@/lib/api/bookings";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import {
  useCurrencyChoice,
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
import { formatDateRange, formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { FixPayout } from "./fix-payout";

const pageSize = 20;
const statuses = Object.keys(paymentStatusLabel) as PaymentStatus[];
// Days back from today, including today. The backend always lists a date range.
const periods = LIVE ? [7, 30, 90, 365] : [7, 30];
// A receipt exists once the payment is captured.
const captured: PaymentStatus[] = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED", "DISPUTED"];

const money = (amount: number | null, currency: Currency) => (amount === null ? "Not taken yet" : formatMoney(amount, currency));

// ISO date-time → "7 Oct 2026", or with time "7 Oct 2026, 08:40 WAT", in the vendor's time zone.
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
  return withTime ? `${date}, ${p.hour}:${p.minute} ${zoneLabel(timeZone)}` : date;
}

export function Transactions() {
  const me = useMe();
  const branch = useCurrentBranch();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState(7);
  const { currency = "NGN", codes, pick } = useCurrencyChoice();
  const [status, setStatus] = useState<PaymentStatus | "all">("all");
  const [open, setOpen] = useState<Transaction | null>(null);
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
  const total = list.data?.totals.find((t) => t.currency === currency);
  const filtered = search !== "" || status !== "all";

  return (
    <Page
      title="Transactions"
      intro="Every payment a guest has made to you, and what it became."
      actions={
        <Btn kind="soft" disabled={!list.data?.transactions.length} busy={exportCsv.isPending} onClick={() => exportCsv.mutate(filters)}>
          <Download aria-hidden />
          Download CSV
        </Btn>
      }
    >
      <Failed error={exportCsv.error} fallback="We couldn’t make the file. Try again." />
      <div className="k-bar">
        <SearchBox label="Find a guest or booking" value={query} onChange={setQuery} />
        <PillSelect label="Period" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
          {periods.map((p) => <option key={p} value={p}>Last {p} days</option>)}
        </PillSelect>
        <PillSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as PaymentStatus | "all")}>
          <option value="all">Any status</option>
          {statuses.map((s) => <option key={s} value={s}>{paymentStatusLabel[s]}</option>)}
        </PillSelect>
        <PillSelect label="Currency" value={currency} onChange={(e) => pick(e.target.value as Currency)}>
          {codes.map((c) => <option key={c} value={c}>{c}</option>)}
        </PillSelect>
      </div>

      <Loaded query={list} what="your transactions">
        {(data) => (
          <div className="grid gap-5">
            {total && data.transactions.length > 0 && (
              <Stats
                label={`Totals, ${formatDateRange(filters.from, filters.to)}`}
                items={[
                  { label: "Guests paid", value: formatMoney(total.gross, currency), note: LIVE ? "After refunds" : formatDateRange(filters.from, filters.to) },
                  { label: "BRDRS fee", value: formatMoney(total.fee, currency) },
                  { label: "You receive", value: formatMoney(total.net, currency), note: LIVE ? "After fees, before anything on hold" : "After fees and refunds" },
                ]}
              />
            )}
            <div className="k-card flush">
              <Table
                label="Transactions"
                rows={data.transactions}
                keyOf={(t) => t.id}
                onOpen={setOpen}
                empty={
                  filtered ? (
                    <Empty title="No transactions match" actions={<Btn kind="soft" onClick={() => { setQuery(""); setStatus("all"); }}>Show everything</Btn>}>
                      Try another name, booking number or status.
                    </Empty>
                  ) : (
                    <Empty mood="waiting" title="No payments in this period">Try a longer period or another currency.</Empty>
                  )
                }
                columns={[
                  { head: "Booking", cell: (t) => <><b>{t.guestName}</b><small>{t.bookingReference}</small></> },
                  { head: "Date", cell: (t) => stamp(t.date, me.vendor.timezone) },
                  { head: "Status", cell: (t) => <Status tone={paymentTone[t.status]}>{paymentStatusLabel[t.status]}</Status> },
                  { head: "Guest paid", end: true, cell: (t) => formatMoney(t.gross, t.currency) },
                  { head: "BRDRS fee", end: true, cell: (t) => (t.fee === null ? "" : formatMoney(t.fee, t.currency)) },
                  { head: "You receive", end: true, cell: (t) => <b>{money(t.net, t.currency)}</b> },
                ]}
              />
            </div>
            <Pager label="Transactions pages" page={page} totalPages={data.pagination.totalPages} onPage={(next) => setPaging({ key: filterKey, page: next })} />
            <p className="text-sm text-(--soft)">{data.feeNote}</p>
          </div>
        )}
      </Loaded>

      <Sheet side open={!!open} onClose={() => setOpen(null)} title={open?.guestName ?? ""}>
        {open && <SelectedTransaction id={open.id} />}
      </Sheet>
    </Page>
  );
}

function SelectedTransaction({ id }: { id: string }) {
  const detail = useTransaction(id);
  return <Loaded query={detail} what="this payment">{(t) => <TransactionDetails t={t} />}</Loaded>;
}

const payoutWord = { PENDING: "Goes out in", PROCESSING: "On its way in", COMPLETED: "Paid in", FAILED: "Came back in" };

function TransactionDetails({ t }: { t: TransactionDetail }) {
  const receipt = useReceipt();
  const taken = t.capturedAt
    ? { label: "Paid", value: stamp(t.capturedAt, t.timezone, true) }
    : t.voidedAt
      ? { label: "Hold released", value: stamp(t.voidedAt, t.timezone, true) }
      : { label: "On hold since", value: stamp(t.authorizedAt, t.timezone, true) };

  return (
    <div className="k-form gap-8">
      <div>
        <Status tone={paymentTone[t.status]}>{paymentStatusLabel[t.status]}</Status>
        <p className="font-display mt-4 text-[44px] leading-none font-extrabold tracking-[-0.045em] tabular-nums">{formatMoney(t.net ?? t.gross, t.currency)}</p>
        <p className="mt-2.5 text-(--soft)">
          {t.net === null ? (t.voidedAt ? "Never taken, so there’s nothing to pay out." : "We take this when you accept the request.") : t.held > 0 ? "On hold while the dispute is open." : "Yours, after the fee."}
        </p>
      </div>

      <Lines
        rows={[
          ...t.items.map((item) => ({ label: item.line, value: formatMoney(item.total, t.currency) })),
          ...(t.fee !== null ? [{ label: `BRDRS fee${t.feeRatePercent ? ` (${t.feeRatePercent}%)` : ""}`, value: formatMoney(-t.fee, t.currency) }] : []),
          ...(t.refunded > 0 ? [{ label: "Refunded to the guest", value: formatMoney(-t.refunded, t.currency) }] : []),
        ]}
        total={t.net === null ? { label: "Guest’s total", value: formatMoney(t.gross, t.currency) } : { label: "You receive", value: formatMoney(t.net, t.currency) }}
      />

      <Lines
        rows={[
          { label: "Booking", value: `${t.bookingReference}, ${formatLongDate(t.date)}` },
          taken,
          { label: "Paid with", value: `${t.paymentMethod}, ${t.currency}` },
          { label: "Payment", value: t.reference },
          ...(t.payout ? [{ label: payoutWord[t.payout.status], value: t.payout.reference }] : t.net !== null && t.status !== "REFUNDED" ? [{ label: "Payout", value: t.held > 0 ? "When the dispute is settled" : "Not in one yet" }] : []),
        ]}
      />
      <p className="text-sm text-(--soft)">{t.feeNote}</p>

      <Failed error={receipt.error} fallback="We couldn’t make the receipt. Try again." />
      <div className="k-acts">
        <Btn to={`/bookings/details?id=${t.bookingId}`}>Open booking</Btn>
        {captured.includes(t.status) && (
          <Btn
            kind="soft"
            busy={receipt.isPending}
            onClick={() =>
              receipt.mutate(t.id, {
                onSuccess: (r) => saveFile(`receipt-${r.receiptNumber}.html`, receiptHtml(r, t.timezone), "text/html"),
              })
            }
          >
            <Download aria-hidden />
            Receipt
          </Btn>
        )}
        {t.payout?.status === "FAILED" && <FixPayout kind="soft" currency={t.currency} />}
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
    ["Payment method", `${r.paymentMethod}, ${r.currency}`],
    ...r.items.map((i): [string, string] => [i.line, money(i.total, r.currency)]),
    ["Guest paid", money(r.gross, r.currency)],
    ...(r.refunded > 0 ? [["Refunded", money(r.refunded, r.currency)] as [string, string]] : []),
    ["BRDRS fee", money(r.fee, r.currency)],
    ["You receive", money(r.net, r.currency)],
  ];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt ${escapeHtml(r.receiptNumber)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px}td{padding:6px 0;vertical-align:top}td+td{text-align:right;padding-left:24px}</style>
</head><body><h1>${escapeHtml(r.vendorName)}</h1><table>${rows
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table></body></html>`;
}

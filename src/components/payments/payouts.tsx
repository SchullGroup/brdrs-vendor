"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { at } from "@/components/bookings/status";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import {
  useDownloadStatement,
  usePayout,
  usePayouts,
  type PayoutDetail,
  type PayoutList,
  type PayoutStatus,
  type PayoutSummary,
} from "@/lib/api/payments";
import { formatDate, formatDateRange, formatMoney, formatShortDate, formatShortDateRange } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const pagerButton =
  "rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const pageSize = 20;

const statusTextClass: Record<PayoutStatus, string> = {
  PENDING: "text-muted",
  PROCESSING: "text-brand",
  COMPLETED: "text-success",
  FAILED: "text-red-600",
};

const summaries = [
  ["pending", "Pending", "Scheduled"],
  ["processing", "Processing", "Expected"],
  ["lastCompleted", "Last completed", "Paid"],
] as const;

// "5–7 Oct · Scheduled 16 Oct"
function summaryNote(p: PayoutSummary, verb: string) {
  const date = p.completedAt ?? p.expectedAt ?? p.scheduledFor;
  const period = formatShortDateRange(p.periodStart, p.periodEnd);
  return date ? `${period} · ${verb} ${formatShortDate(date)}` : period;
}

export function Payouts() {
  const [page, setPage] = useState(1);
  const list = usePayouts(page, pageSize);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const statement = useDownloadStatement();

  const data = list.data;
  // The batch being transferred is the one a vendor is most likely to be checking on.
  const selected =
    data?.payouts.find((p) => p.id === selectedId) ??
    (data && (data.summary.processing ?? data.summary.pending ?? data.payouts[0]));

  function select(id: string) {
    setSelectedId(id);
    // Below the table, the details can be off screen.
    detailsRef.current?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Payouts</h1>
        <Link href="/payments/payout-settings" className={buttonClass}>
          Payout settings
        </Link>
      </div>

      {list.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(list.error, "We couldn't load your payouts.")}</p>
          <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading payouts…
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {summaries.map(([key, label, verb]) => {
              const p = data.summary[key];
              return (
                <div key={key} className="rounded-lg border border-line bg-white px-6 py-6">
                  <p className="text-[15px] text-muted">{label}</p>
                  <p className="mt-4 text-2xl leading-none font-semibold xl:text-[30px]">
                    {p ? formatMoney(p.amount, p.currency) : "—"}
                  </p>
                  <p className="mt-5 text-sm text-muted">
                    {p ? summaryNote(p, verb) : `No ${label.toLowerCase()} payout`}
                  </p>
                </div>
              );
            })}
          </div>

          <section className={`mt-6 ${card}`}>
            <h2 className="text-lg font-semibold">Payout history</h2>
            {data.payouts.length === 0 ? (
              <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No payouts yet.</p>
            ) : (
              <PayoutsTable
                payouts={data.payouts}
                selectedId={selected?.id}
                onSelect={select}
                onStatement={(id, reference) => statement.mutate({ id, reference })}
                downloading={statement.isPending ? statement.variables.id : undefined}
              />
            )}
            {statement.error && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {errorMessage(statement.error, "We couldn't download the statement. Try again.")}
              </p>
            )}
            {data.pagination.totalPages > 1 && (
              <nav aria-label="Payout pages" className="mt-5 flex items-center justify-end gap-3">
                <p className="text-[15px] text-muted">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </p>
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={pagerButton}>
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage(page + 1)}
                  className={pagerButton}
                >
                  Next
                </button>
              </nav>
            )}
            <p className="mt-4 text-[13px] text-muted">{data.note}</p>
          </section>

          {selected && (
            <div ref={detailsRef} className="mt-6 scroll-mt-6">
              <SelectedPayout
                id={selected.id}
                onStatement={(p) => statement.mutate({ id: p.id, reference: p.reference })}
                downloading={statement.isPending && statement.variables.id === selected.id}
              />
            </div>
          )}
        </>
      )}
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

function PayoutsTable({
  payouts,
  selectedId,
  onSelect,
  onStatement,
  downloading,
}: {
  payouts: PayoutList["payouts"];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onStatement: (id: string, reference: string) => void;
  downloading: string | undefined;
}) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            <th className={headCell}>Payout</th>
            <th className={headCell}>Booking period</th>
            <th className={headCell}>Net amount</th>
            <th className={headCell}>Status</th>
            <th className={headCell}>Statement</th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {payouts.map((p) => {
            const isSelected = p.id === selectedId;
            return (
              <tr
                key={p.id}
                className={`relative grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 ${
                  isSelected ? "border-brand bg-brand-soft md:border-line" : "border-line hover:bg-subtle"
                }`}
              >
                <td className={`col-span-2 ${cell}`}>
                  {/* The button covers the row (under the statement button), so any part of it selects the payout. */}
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelect(p.id)}
                    className="font-medium after:absolute after:inset-0 md:font-normal"
                  >
                    {p.reference}
                  </button>
                </td>
                <td className={`whitespace-nowrap ${cell}`}>{formatDateRange(p.periodStart, p.periodEnd)}</td>
                <td className={`text-right whitespace-nowrap md:text-left ${cell}`}>
                  {formatMoney(p.netAmount, p.currency)}
                </td>
                <td className={`text-sm ${statusTextClass[p.status]} ${cell}`}>{payoutStatusLabel[p.status]}</td>
                <td className={`text-right md:text-left ${cell}`}>
                  {/* Above the row's button, so it isn't covered. */}
                  <button
                    type="button"
                    disabled={downloading !== undefined}
                    onClick={() => onStatement(p.id, p.reference)}
                    className="relative whitespace-nowrap hover:text-brand disabled:cursor-not-allowed disabled:text-muted"
                  >
                    {downloading === p.id ? "Downloading…" : "Download CSV"}
                    <span className="sr-only"> statement for {p.reference}</span>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SelectedPayout({
  id,
  onStatement,
  downloading,
}: {
  id: string;
  onStatement: (p: PayoutDetail) => void;
  downloading: boolean;
}) {
  const detail = usePayout(id);

  if (detail.isError) {
    return (
      <div role="alert" className={card}>
        <p className="text-[15px]">{errorMessage(detail.error, "We couldn't load this payout.")}</p>
        <button type="button" onClick={() => detail.refetch()} className={`mt-4 ${buttonClass}`}>
          Try again
        </button>
      </div>
    );
  }
  if (!detail.data) {
    return (
      <p role="status" className="text-[15px] text-muted">
        Loading payout…
      </p>
    );
  }
  return <PayoutDetails p={detail.data} onStatement={onStatement} downloading={downloading} />;
}

function PayoutDetails({
  p,
  onStatement,
  downloading,
}: {
  p: PayoutDetail;
  onStatement: (p: PayoutDetail) => void;
  downloading: boolean;
}) {
  const timeZone = useMe().vendor.timezone;
  const progress = p.transferProgress;
  const money = (amount: number) => formatMoney(amount, p.currency);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className={card}>
        <h2 className="text-lg font-semibold">
          {p.reference} · {payoutStatusLabel[p.status]}
        </h2>
        <div className="mt-5 flex flex-col gap-4 text-[15px]">
          <p>Gross booking value: {money(p.grossAmount)}</p>
          <p>
            BRDRS fee · {p.feeRatePercent}%: {money(p.feeAmount)}
          </p>
        </div>
        <hr className="my-5 border-line" />
        <p className="text-[15px]">Net payout: {money(p.netAmount)}</p>
        <button
          type="button"
          disabled={downloading}
          onClick={() => onStatement(p)}
          className={`mt-5 flex items-center gap-2 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}
        >
          <Download className="size-4" aria-hidden />
          {downloading ? "Downloading…" : "Download statement"}
        </button>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Transfer progress</h2>
        <div className="mt-5 flex flex-col gap-4 text-[15px]">
          {progress.queuedAt && <p>Queued: {at(progress.queuedAt, timeZone)}</p>}
          {progress.processingAt && <p>Processing: {at(progress.processingAt, timeZone)}</p>}
          {p.status === "COMPLETED" && progress.completedAt ? (
            <p>Paid: {formatDate(progress.completedAt)}</p>
          ) : p.status === "PROCESSING" && progress.expectedAt ? (
            <p>Expected completion: {formatDate(progress.expectedAt)}</p>
          ) : p.status === "PENDING" && progress.scheduledFor ? (
            <p>Scheduled: {formatDate(progress.scheduledFor)}</p>
          ) : p.status === "FAILED" ? (
            <p className="text-red-600">The transfer failed.</p>
          ) : null}
        </div>
        {p.destination && <p className="mt-5 text-sm text-muted">{p.destination}</p>}
        <p className="mt-4 text-sm text-muted">{p.feeNote}</p>
      </section>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { formatDate, formatDateRange, formatMoney, formatShortDate, formatShortDateRange, formatTime } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";
import { formatPayoutAccount, payoutAccount, payoutDate, payoutInProgress } from "@/lib/payments";
import { illustrativeFeePercent, useVendorStore, type Payout, type PayoutStatus } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

const statusTextClass: Record<PayoutStatus, string> = {
  pending: "text-muted",
  processing: "text-brand",
  completed: "text-success",
};

const dateVerb: Record<PayoutStatus, string> = { pending: "Scheduled", processing: "Expected", completed: "Paid" };
const dateLabel: Record<PayoutStatus, string> = { pending: "Scheduled", processing: "Expected completion", completed: "Paid" };

const net = (p: Payout) => p.gross - p.fee;
const at = (iso: string) => `${formatShortDate(iso)} · ${formatTime(iso)}`;

export function Payouts() {
  const payouts = useVendorStore((s) => s.payouts);
  const settings = useVendorStore((s) => s.payoutSettings);
  // The batch being transferred is the one a vendor is most likely to be checking on.
  const [selectedId, setSelectedId] = useState(() => payoutInProgress(payouts)?.id);
  const detailsRef = useRef<HTMLDivElement>(null);
  const selected = payouts.find((p) => p.id === selectedId) ?? payouts[0];

  const summary = (status: PayoutStatus) => payouts.find((p) => p.status === status);
  const when = (p: Payout) =>
    `${formatShortDateRange(p.periodStart, p.periodEnd)} · ${dateVerb[p.status]} ${formatShortDate(payoutDate(p, settings))}`;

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

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {(["pending", "processing", "completed"] as const).map((status) => {
          const p = summary(status);
          return (
            <div key={status} className="rounded-lg border border-line bg-white px-6 py-6">
              <p className="text-[15px] text-muted">{status === "completed" ? "Last completed" : payoutStatusLabel[status]}</p>
              <p className="mt-4 text-2xl leading-none font-semibold xl:text-[30px]">{p ? formatMoney(net(p)) : "—"}</p>
              <p className="mt-5 text-sm text-muted">{p ? when(p) : `No ${payoutStatusLabel[status].toLowerCase()} payout`}</p>
            </div>
          );
        })}
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Payout history</h2>
        {payouts.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No payouts yet.</p>
        ) : (
          <PayoutsTable payouts={payouts} selectedId={selected?.id} onSelect={select} />
        )}
        <p className="mt-4 text-[13px] text-muted">
          Pending amounts can change for refunds or disputes before release. Statements can&apos;t be downloaded yet.
        </p>
      </section>

      {selected && (
        <div ref={detailsRef} className="mt-6 grid scroll-mt-6 items-start gap-5 lg:grid-cols-2">
          <section className={card}>
            <h2 className="text-lg font-semibold">
              {selected.id} · {payoutStatusLabel[selected.status]}
            </h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px]">
              <p>Gross booking value: {formatMoney(selected.gross)}</p>
              <p>
                BRDRS fee · Illustrative {illustrativeFeePercent}%: {formatMoney(selected.fee)}
              </p>
            </div>
            <hr className="my-5 border-line" />
            <p className="text-[15px]">Net payout: {formatMoney(net(selected))}</p>
            {/* Disabled until BRDRS issues statements. */}
            <button
              type="button"
              disabled
              className={`mt-5 flex items-center gap-2 ${buttonClass} disabled:cursor-not-allowed disabled:text-muted`}
            >
              <Download className="size-4" aria-hidden />
              Download statement
            </button>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Transfer progress</h2>
            <div className="mt-5 flex flex-col gap-4 text-[15px]">
              {selected.queuedAt && <p>Queued: {at(selected.queuedAt)}</p>}
              {selected.processingAt && <p>Processing: {at(selected.processingAt)}</p>}
              <p>
                {dateLabel[selected.status]}:{" "}
                {formatDate(payoutDate(selected, settings))}
              </p>
            </div>
            <p className="mt-5 text-sm text-muted">{formatPayoutAccount(payoutAccount(selected, settings))} · NGN</p>
            <p className="mt-4 text-sm text-muted">Sample fee only. Refer to your agreement for actual charges.</p>
          </section>
        </div>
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
}: {
  payouts: Payout[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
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
                    {p.id}
                  </button>
                </td>
                <td className={`whitespace-nowrap ${cell}`}>{formatDateRange(p.periodStart, p.periodEnd)}</td>
                <td className={`text-right whitespace-nowrap md:text-left ${cell}`}>{formatMoney(net(p))}</td>
                <td className={`text-sm ${statusTextClass[p.status]} ${cell}`}>{payoutStatusLabel[p.status]}</td>
                <td className={`text-right md:text-left ${cell}`}>
                  {/* Disabled until BRDRS issues statements. Above the row's button, so it isn't covered. */}
                  <button type="button" disabled className="relative whitespace-nowrap disabled:cursor-not-allowed disabled:text-muted">
                    Download PDF<span className="sr-only"> statement for {p.id}</span>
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

"use client";

import type { OverviewPayout } from "@/lib/api/overview";
import { formatDate, formatMoney, formatShortDate } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

export function PayoutInProgress({ payout }: { payout: OverviewPayout }) {

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Payout in progress</h2>
      <p className="mt-5 text-[15px]">
        Period: {formatShortDate(payout.periodStart)}–{formatShortDate(payout.periodEnd)}
      </p>
      <p className="mt-5 text-[15px]">Amount: {formatMoney(payout.amount, payout.currency)}</p>
      <p className="mt-5 text-sm font-medium text-brand">{payoutStatusLabel[payout.status.toLowerCase() as Lowercase<OverviewPayout["status"]>]}</p>
      {payout.date && (
        <p className="mt-5 text-sm text-muted">
          {payout.status === "PROCESSING" ? "Expected in your account on" : "Scheduled for"} {formatDate(payout.date)}.
        </p>
      )}
    </section>
  );
}

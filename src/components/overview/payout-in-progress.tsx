"use client";

import { formatDate, formatMoney, formatShortDate } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";
import { useVendorStore } from "@/store/vendor-store";

export function PayoutInProgress() {
  const payout = useVendorStore((s) => s.overview.payout);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Payout in progress</h2>
      <p className="mt-5 text-[15px]">
        Period: {formatShortDate(payout.periodStart)}–{formatShortDate(payout.periodEnd)}
      </p>
      <p className="mt-5 text-[15px]">Amount: {formatMoney(payout.amount)}</p>
      <p className="mt-5 text-sm font-medium text-brand">{payoutStatusLabel[payout.status]}</p>
      <p className="mt-5 text-sm text-muted">Expected in your account on {formatDate(payout.expectedOn)}.</p>
    </section>
  );
}

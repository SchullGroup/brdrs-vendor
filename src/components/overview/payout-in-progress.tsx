"use client";

import { Group, bankOf } from "@/components/parts";
import { Btn } from "@/kit/kit";
import type { OverviewPayout } from "@/lib/api/overview";
import { formatLongDate, formatMoney } from "@/lib/format";

export function PayoutInProgress({ payout }: { payout: OverviewPayout | null }) {
  if (!payout) {
    return (
      <Group title="Money on its way">
        <p className="k-soft mb-4 leading-relaxed">Nothing is scheduled. Money joins a payout once a booking has been and gone.</p>
        <Btn kind="soft" to="/payments/earnings">See your earnings</Btn>
      </Group>
    );
  }
  const arriving = payout.status === "PROCESSING";
  return (
    <Group title="Money on its way">
      <p className="font-display text-[clamp(34px,3.4vw,46px)] leading-none font-extrabold tracking-[-0.045em] tabular-nums">{formatMoney(payout.amount, payout.currency)}</p>
      <p className="mt-4 mb-5 leading-relaxed text-(--soft)">
        {payout.date ? `${arriving ? "Expected" : "Goes out"} ${formatLongDate(payout.date)}` : arriving ? "On its way" : "In your next payout"}
        {payout.destination && `, to ${bankOf(payout.destination)}`}.
      </p>
      <Btn kind="soft" to="/payments/payouts">See this payout</Btn>
    </Group>
  );
}

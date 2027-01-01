"use client";

import { Fragment } from "react";
import { Group, bankOf } from "@/components/parts";
import { useInTheWay } from "@/components/payments/in-the-way";
import { Btn } from "@/kit/kit";
import type { OverviewPayout } from "@/lib/api/overview";
import type { Currency } from "@/lib/api/payments";
import { formatLongDate, formatMoney } from "@/lib/format";

export function PayoutInProgress({ payouts }: { payouts: OverviewPayout[] }) {
  if (!payouts.length) {
    return (
      <Group title="Money on its way">
        <p className="k-soft mb-4 leading-relaxed">Nothing is scheduled. Money joins a payout once a booking has been and gone.</p>
        <Btn kind="soft" to="/payments/earnings">See your earnings</Btn>
      </Group>
    );
  }
  return (
    <Group title="Money on its way">
      {payouts.map((payout) => {
        const arriving = payout.status === "PROCESSING";
        return (
          <Fragment key={payout.id}>
            <p className="font-display text-[clamp(34px,3.4vw,46px)] leading-none font-extrabold tracking-[-0.045em] tabular-nums">{formatMoney(payout.amount, payout.currency)}</p>
            <When payout={payout} arriving={arriving} />
          </Fragment>
        );
      })}
      <Btn kind="soft" to="/payments/payouts">{payouts.length > 1 ? "See your payouts" : "See this payout"}</Btn>
    </Group>
  );
}

/** The day it goes out, or what has to happen first. */
function When({ payout, arriving }: { payout: OverviewPayout; arriving: boolean }) {
  const first = useInTheWay(payout.currency as Currency);
  return (
    <p className="mt-4 mb-5 leading-relaxed text-(--soft)">
      {first && !arriving ? first.then : <>
        {payout.date ? `${arriving ? "Expected" : "Goes out"} ${formatLongDate(payout.date)}` : arriving ? "On its way" : "In your next payout"}
        {payout.destination && `, to ${bankOf(payout.destination)}`}.
      </>}
    </p>
  );
}

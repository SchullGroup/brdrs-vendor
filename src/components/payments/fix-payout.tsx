"use client";

import { Btn, Notice } from "@/kit/kit";
import { useCan } from "@/lib/api/me";
import type { Currency, PayoutList } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useInTheWay } from "./in-the-way";

/** The way out of a payout that came back. Someone who can only look at the money is told who to ask. */
export function FixPayout({ kind = "white", small, currency }: { kind?: "white" | "soft" | "fill"; small?: boolean; currency?: Currency }) {
  const can = useCan();
  if (LIVE ? !can("ACCOUNT", "FULL") : !can("PAYMENTS", "EDIT")) return <span className="text-[15px] font-semibold">Ask the business owner to fix it.</span>;
  return <Btn small={small} kind={kind} to={LIVE && currency ? `/payments/fix?currency=${currency}` : "/payments/fix"}>Fix payout details</Btn>;
}

export function CameBack({ payout: p }: { payout: PayoutList["payouts"][number] }) {
  // Changing the account means it's checked again, so until that's done there's nothing more to fix.
  const block = useInTheWay(p.currency), changed = block && !block.fix;
  return (
    <Notice tone={changed ? "info" : "bad"} title={`Payout ${p.reference} for ${formatMoney(p.netAmount, p.currency)} came back`} actions={changed ? undefined : <FixPayout small currency={p.currency} />}>
      {changed ? "You’ve changed the account since. We’ll send it again as soon as it’s ready." : `The money is safe with us. ${p.cameBack?.says ?? "Check the account it goes to."} Once it’s put right, we’ll send it again.`}
    </Notice>
  );
}

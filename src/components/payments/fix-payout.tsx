"use client";

import { Btn } from "@/kit/kit";
import { useCan } from "@/lib/api/me";

/** The way out of a payout that came back. Someone who can only look at the money is told who to ask. */
export function FixPayout({ kind = "white", small }: { kind?: "white" | "soft" | "fill"; small?: boolean }) {
  if (!useCan()("PAYMENTS", "EDIT")) return <span className="text-[15px] font-semibold">Ask the business owner to fix it.</span>;
  return <Btn small={small} kind={kind} to="/payments/fix">Fix payout details</Btn>;
}

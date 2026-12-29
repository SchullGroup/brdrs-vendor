import type { Tone } from "@/kit/kit";
import type { Earning, EarningState } from "@/lib/api/payments";

export const STATES: Record<EarningState, { name: string; tone: Tone }> = {
  HELD: { name: "Held", tone: "plain" }, SCHEDULED: { name: "Scheduled", tone: "info" }, PAID: { name: "Paid", tone: "good" }, FAILED: { name: "Payout failed", tone: "bad" }, DISPUTED: { name: "Disputed", tone: "warn" },
};
export const sum = (list: Earning[]) => list.reduce((n, e) => n + e.net, 0);

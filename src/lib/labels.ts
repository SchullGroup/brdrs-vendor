import type { PayoutStatus } from "@/store/vendor-store";

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  scheduled: "Scheduled",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
};

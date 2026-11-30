import { illustrativeFeePercent, type Booking, type PaymentCase, type PaymentStatus } from "@/store/vendor-store";

// A transaction is a booking's payment: SK-1042 → TX-1042.
export const transactionId = (b: Pick<Booking, "id">) => b.id.replace(/^SK-/, "TX-");

// The illustrative BRDRS fee (see illustrativeFeePercent) on a booking value, less any refunds.
// null = no fee until the payment is captured.
export function illustrativeFee(value: number, payment: PaymentStatus) {
  return payment === "captured" || payment === "disputed" ? Math.round((value * illustrativeFeePercent) / 100) : null;
}

// What a case is about: the amount asked for or refunded, or the whole charge for a dispute.
export const caseAmount = (c: PaymentCase, gross: number) => (c.kind === "refund" ? c.amount : gross);

export const isOpen = (c: PaymentCase) => c.status === "requested" || c.status === "response_due" || c.status === "under_review";

// What has gone back to the guest: issued refunds, and the whole charge for an accepted dispute.
export function refundedAmount(bookingId: string, gross: number, cases: PaymentCase[]) {
  const refunded = cases
    .filter((c) => c.bookingId === bookingId && (c.status === "refunded" || c.status === "accepted"))
    .reduce((sum, c) => sum + caseAmount(c, gross), 0);
  return Math.min(gross, refunded);
}

// A captured booking's money after refunds: the fee is revised on what's left, and the net is what the vendor keeps.
export function settlement(gross: number, payment: PaymentStatus, refunded: number) {
  const fee = illustrativeFee(gross - refunded, payment);
  return { fee, net: fee === null ? null : gross - refunded - fee };
}

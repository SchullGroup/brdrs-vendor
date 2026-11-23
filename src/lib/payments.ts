import { lagosDay } from "@/lib/format";
import {
  illustrativeFeePercent,
  lagosDate,
  weekdays,
  type Booking,
  type PaymentStatus,
  type Payout,
  type PayoutAccount,
  type PayoutSchedule,
  type PayoutSettings,
} from "@/store/vendor-store";

// A transaction is a booking's payment: SK-1042 → TX-1042.
export const transactionId = (b: Pick<Booking, "id">) => b.id.replace(/^SK-/, "TX-");

// The illustrative BRDRS fee (see illustrativeFeePercent). null = no fee until the payment is captured.
export function illustrativeFee(gross: number, payment: PaymentStatus) {
  return payment === "captured" || payment === "disputed" ? Math.round((gross * illustrativeFeePercent) / 100) : null;
}

// The batch a captured payment is paid out in: the one whose period holds the booking date.
// Undefined for a booking after the latest batch. Disputed payments are held out.
export function payoutFor(b: Booking, payouts: Payout[]) {
  if (b.payment !== "captured") return undefined;
  const day = lagosDay(b.startsAt);
  return payouts.find((p) => p.periodStart <= day && day <= p.periodEnd);
}

// The first payout day after today (Africa/Lagos), as an ISO date.
export function nextPayoutDate(schedule: PayoutSchedule) {
  const due = (iso: string) => {
    if (schedule.frequency === "daily") return true;
    if (schedule.frequency === "monthly") return Number(iso.slice(8)) === schedule.monthDay;
    return weekdays[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7] === schedule.weekday;
  };
  // A monthly day is 1–28, so it comes round within 31 days.
  return Array.from({ length: 31 }, (_, i) => lagosDate(i + 1)).find(due)!;
}

// Where NGN payouts go now.
export function currentPayoutAccount(settings: PayoutSettings): PayoutAccount {
  const wallet = settings.mobileWallet;
  if (settings.ngnDestination === "mobile_money" && wallet) {
    return { kind: "mobile_money", name: wallet.provider, holder: wallet.holder, last4: wallet.phone.slice(-4) };
  }
  const bank = settings.bankAccounts.NGN!;
  return { kind: "bank", name: bank.bank, holder: bank.holder, last4: bank.accountNumber.slice(-4) };
}

// → "Access Bank · Sahara Kitchen Ltd · Account ending 8821"
export const formatPayoutAccount = (a: PayoutAccount) =>
  `${a.name} · ${a.holder} · ${a.kind === "bank" ? "Account" : "Wallet"} ending ${a.last4}`;

// A pending batch goes out on the next payout day, to the current account.
export const payoutDate = (p: Payout, settings: PayoutSettings) => p.completesOn ?? nextPayoutDate(settings.schedule);
export const payoutAccount = (p: Payout, settings: PayoutSettings) => p.account ?? currentPayoutAccount(settings);

// The payout the overview follows: the one being transferred, else the next one.
export const payoutInProgress = (payouts: Payout[]) =>
  payouts.find((p) => p.status === "processing") ?? payouts.find((p) => p.status === "pending");

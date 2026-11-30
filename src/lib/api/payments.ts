"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saveFile } from "@/lib/csv";
import type { Pagination, PaymentStatus } from "./bookings";
import { api } from "./client";

// Shapes from BRDRS-BACKEND vendorPaymentService. Dates are "YYYY-MM-DD" in the vendor's time
// zone, date-times are ISO, money is a plain number in `currency`.

export type Currency = "NGN" | "USD" | "GBP" | "EUR";
export const currencies: Currency[] = ["NGN", "USD", "GBP", "EUR"];

export type Transaction = {
  id: string;
  reference: string; // "TX-1042"
  bookingId: string; // UUID
  bookingReference: string; // "SK-1042"
  guestName: string;
  branchId: string;
  date: string; // captured, else authorized
  currency: Currency;
  gross: number;
  fee: number | null; // null until captured; revised after refunds
  net: number | null;
  refunded: number;
  held: number; // held back while a dispute is open
  status: PaymentStatus;
};

export type TransactionList = {
  range: { from: string; to: string };
  feeRatePercent: number;
  feeNote: string;
  transactions: Transaction[];
  totals: { currency: Currency; gross: number; fee: number; net: number }[];
  pagination: Pagination;
};

export type PayoutStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export type TransactionDetail = Transaction & {
  timezone: string;
  guest: { name: string; email: string | null };
  items: { name: string; quantity: number; unitPrice: number; line: string; total: number }[];
  feeRatePercent: number;
  paymentMethod: string; // "BRDRS wallet"
  authorizedAt: string;
  capturedAt: string | null;
  voidedAt: string | null;
  payout: { id: string; reference: string; status: PayoutStatus } | null;
  remainingGross: number | null;
  feeNote: string;
};

// Only for a captured payment (the backend answers 400 before capture).
export type Receipt = {
  receiptNumber: string;
  vendorName: string;
  bookingReference: string;
  guest: { name: string; email: string | null };
  capturedAt: string;
  paymentMethod: string;
  currency: Currency;
  items: TransactionDetail["items"];
  gross: number;
  refunded: number;
  fee: number | null;
  net: number | null;
};

export type TransactionsParams = {
  branchId?: string;
  from: string;
  to: string;
  currency: Currency;
  status?: PaymentStatus;
  search?: string;
};

export function useTransactions(params: TransactionsParams & { page: number; limit: number }) {
  return useQuery({
    queryKey: ["payments", "transactions", params],
    queryFn: () => api.get<TransactionList>("/vendor/payments/transactions", { query: params }),
    placeholderData: keepPreviousData, // keep the rows while a search or page loads
  });
}

export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: ["payments", "transaction", id],
    queryFn: () => api.get<TransactionDetail>(`/vendor/payments/transactions/${id}`),
    enabled: !!id,
  });
}

// Every transaction the filters match (up to 10,000), not only the page shown.
export function useExportTransactions() {
  return useMutation({
    mutationFn: async (params: TransactionsParams) =>
      saveFile(
        `transactions-${params.from}-to-${params.to}.csv`,
        await api.text("/vendor/payments/transactions/export", { query: params }),
        "text/csv",
      ),
  });
}

export function useReceipt() {
  return useMutation({
    mutationFn: (id: string) => api.get<Receipt>(`/vendor/payments/transactions/${id}/receipt`),
  });
}

export type PayoutSummary = {
  id: string;
  reference: string; // "PO-1009"
  amount: number; // net
  currency: Currency;
  periodStart: string;
  periodEnd: string;
  scheduledFor: string | null;
  expectedAt: string | null;
  completedAt: string | null; // date-time
  destination: string | null; // "Access Bank · Sahara Kitchen Ltd · ending 8821 · NGN"
};

export type PayoutList = {
  currency: Currency; // the settlement currency
  summary: { pending: PayoutSummary | null; processing: PayoutSummary | null; lastCompleted: PayoutSummary | null };
  note: string;
  payouts: {
    id: string;
    reference: string;
    periodStart: string;
    periodEnd: string;
    netAmount: number;
    currency: Currency;
    status: PayoutStatus;
  }[];
  pagination: Pagination;
};

export type PayoutDetail = {
  id: string;
  reference: string;
  status: PayoutStatus;
  currency: Currency;
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  feeRatePercent: number;
  destination: string | null;
  transferProgress: {
    scheduledFor: string | null;
    queuedAt: string | null; // date-time
    processingAt: string | null; // date-time
    expectedAt: string | null;
    completedAt: string | null; // date-time
  };
  transactions: Transaction[];
  feeNote: string;
};

export function usePayouts(page: number, limit: number) {
  return useQuery({
    queryKey: ["payments", "payouts", page, limit],
    queryFn: () => api.get<PayoutList>("/vendor/payments/payouts", { query: { page, limit } }),
    placeholderData: keepPreviousData,
  });
}

export function usePayout(id: string | undefined) {
  return useQuery({
    queryKey: ["payments", "payout", id],
    queryFn: () => api.get<PayoutDetail>(`/vendor/payments/payouts/${id}`),
    enabled: !!id,
  });
}

export function useDownloadStatement() {
  return useMutation({
    mutationFn: async ({ id, reference }: { id: string; reference: string }) =>
      saveFile(`payout-${reference}.csv`, await api.text(`/vendor/payments/payouts/${id}/statement`), "text/csv"),
  });
}

export type PayoutSchedule = "DAILY" | "WEEKLY" | "MONTHLY";
export type PayoutMethod = "BANK" | "MOBILE_MONEY";

export type PayoutAccount = {
  currency: Currency;
  method: PayoutMethod;
  bankName: string | null;
  bankCode: string | null;
  accountHolder: string;
  accountNumberMasked: string | null; // "••••8821"
  mobileProvider: string | null;
  walletPhone: string | null; // "+2348123456789"
  isVerified: boolean; // set by BRDRS; any change to the account resets it
  verifiedAt: string | null;
  label: string;
};

export type ScheduleInput = {
  schedule: PayoutSchedule;
  payoutDay: number; // WEEKLY: 1 (Monday) to 7 (Sunday). MONTHLY: 1 to 28. Unused for DAILY.
  settlementCurrency: Currency;
};

export type PayoutSettings = {
  schedule: ScheduleInput & { nextScheduledPayout: string };
  accounts: PayoutAccount[]; // one per currency: a bank account or a mobile-money wallet
  currencyAccounts: { currency: Currency; linked: boolean; label: string | null }[]; // NGN, USD and any linked
  note: string;
};

export type PayoutAccountInput =
  | { method: "BANK"; bankName: string; accountHolder: string; accountNumber: string }
  | { method: "MOBILE_MONEY"; mobileProvider: string; walletPhone: string; accountHolder: string };

const settingsKey = ["payments", "payout-settings"];

export function usePayoutSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => api.get<PayoutSettings>("/vendor/payments/payout-settings"),
  });
}

// The settlement currency is the currency Payouts lists.
export function useSaveSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScheduleInput) => api.put<PayoutSettings>("/vendor/payments/payout-settings", input),
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKey, settings);
      return queryClient.invalidateQueries({ queryKey: ["payments", "payouts"] });
    },
  });
}

// Links the currency's payout account, replacing the one it had.
export function useSavePayoutAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ currency, input }: { currency: Currency; input: PayoutAccountInput }) =>
      api.put<PayoutSettings>(`/vendor/payments/payout-accounts/${currency}`, input),
    onSuccess: (settings) => queryClient.setQueryData(settingsKey, settings),
  });
}

// The first payout day from `today` (BRDRS-BACKEND vendorPaymentCore.nextPayoutDate), so the
// schedule form can show it before saving.
export function nextPayoutDate(today: string, schedule: PayoutSchedule, payoutDay: number) {
  const d = new Date(`${today}T00:00:00Z`);
  if (schedule === "DAILY") {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (schedule === "WEEKLY") {
    const weekday = ((d.getUTCDay() + 6) % 7) + 1; // 1 = Monday … 7 = Sunday
    d.setUTCDate(d.getUTCDate() + ((payoutDay - weekday + 7) % 7));
  } else {
    if (d.getUTCDate() > payoutDay) d.setUTCMonth(d.getUTCMonth() + 1, 1);
    d.setUTCDate(payoutDay);
  }
  return d.toISOString().slice(0, 10);
}

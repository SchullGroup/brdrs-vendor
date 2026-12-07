"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saveFile } from "@/lib/csv";
import type { Pagination, PaymentStatus } from "./bookings";
import { api } from "./client";
import { signedLinkRefresh, type FileLink, type NewFile } from "./files";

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
  | { method: "BANK"; bankName: string; bankCode?: string; accountHolder: string; accountNumber: string }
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

// Nigerian banks from the payment provider. An NGN bank account needs one of these codes.
export type Bank = { name: string; code: string };

export function useBanks() {
  return useQuery({
    queryKey: ["payments", "banks"],
    queryFn: () => api.get<Bank[]>("/vendor/payments/banks"),
    staleTime: Infinity,
  });
}

// The name the bank holds for a 10-digit NGN account number. Saving stores this name, not a typed one.
export function useAccountName(bankCode: string, accountNumber: string) {
  return useQuery({
    queryKey: ["payments", "account-name", bankCode, accountNumber],
    queryFn: () =>
      api.post<{ accountName: string; bankCode: string; accountNumber: string }>(
        "/vendor/payments/payout-accounts/verify",
        { bankCode, accountNumber },
      ),
    enabled: !!bankCode && /^\d{10}$/.test(accountNumber),
    staleTime: Infinity,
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

// Refused while the currency has payouts pending or processing.
export function useUnlinkPayoutAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (currency: Currency) => api.delete<PayoutSettings>(`/vendor/payments/payout-accounts/${currency}`),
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

// Refunds & disputes (BRDRS-BACKEND vendorCaseService) ----------------------------------------

export type CaseKind = "REFUND" | "DISPUTE";
export type CaseStatus =
  | "REQUESTED" // refund
  | "REFUNDED"
  | "DECLINED"
  | "RESPONSE_DUE" // dispute
  | "UNDER_REVIEW"
  | "ACCEPTED"
  | "WON"
  | "LOST";

export type CaseRow = {
  id: string;
  reference: string; // "RF-201", "DP-202"
  kind: CaseKind;
  bookingId: string;
  bookingReference: string;
  guestName: string;
  amount: number; // asked for, then refunded; for a dispute, the amount in dispute
  currency: Currency;
  reason: string;
  status: CaseStatus;
  statusLabel: string; // "Refund requested"
  isOpen: boolean;
  respondBy: string | null; // date-time, disputes only
};

type CaseBase = CaseRow & {
  booking: { id: string; reference: string; date: string };
  transaction: { id: string; reference: string; gross: number; refunded: number; status: PaymentStatus };
  customerNote: string | null;
  decidedAt: string | null;
};

export type CaseDetail =
  | (CaseBase & {
      kind: "REFUND";
      refund: {
        requestedAmount: number;
        reasonOptions: string[];
        remainingBookingValue: number; // after the requested amount
        declineReason: string | null;
        note: string;
      };
    })
  | (CaseBase & {
      kind: "DISPUTE";
      dispute: {
        respondBy: string | null;
        heldAmount: number;
        banner: string; // "NGN 21,600 net is held while this case is open."
        response: string | null;
        evidence: FileLink[];
        canRespond: boolean; // waiting for a response, before the deadline
      };
    });

export type CaseList = { cases: CaseRow[]; pagination: Pagination };

export function useCases(params: {
  filter: "all" | "open" | "closed";
  branchId?: string; // every branch the user can see when left out
  page: number;
  limit: number;
}) {
  return useQuery({
    queryKey: ["payments", "cases", params],
    queryFn: () => api.get<CaseList>("/vendor/payments/cases", { query: params }),
    placeholderData: keepPreviousData,
  });
}

export function useCase(id: string) {
  return useQuery({
    queryKey: ["payments", "case", id],
    queryFn: () => api.get<CaseDetail>(`/vendor/payments/cases/${id}`),
    refetchInterval: signedLinkRefresh,
  });
}

export type CaseAction =
  | { action: "refund"; body: { amount: number; reason?: string } }
  | { action: "decline-refund"; body: { reason: string } }
  | { action: "response"; body: { response: string; evidence?: NewFile[] } }
  | { action: "evidence"; body: { evidence: NewFile[] } } // an open dispute, up to 20 files in all
  | { action: "accept-dispute"; body?: undefined };

// A decision changes the case, the transaction, any pending payout and the overview.
export function useCaseAction(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, body }: CaseAction) => api.post<CaseDetail>(`/vendor/payments/cases/${id}/${action}`, body),
    onSuccess: (detail) => {
      queryClient.setQueryData(["payments", "case", id], detail);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["payments"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    },
  });
}

// Financial reports ------------------------------------------------------------------------------

export type ReportType = "TRANSACTIONS_PAYOUTS" | "TRANSACTIONS" | "REFUNDS_DISPUTES";

export type ReportParams = {
  from: string;
  to: string;
  currency?: Currency; // none: every currency, with separate totals
  type: ReportType;
  branchId?: string;
};

export type Report = {
  vendorName: string;
  generatedAt: string;
  period: { from: string; to: string };
  type: ReportType;
  feeRatePercent: number;
  note: string;
  excluded: { authorizedBookings: string[]; openRefundRequests: string[] }; // references
  feeNote: string;
  // Captured payments, by capture date. NGN and USD always, and any other currency with payments.
  currencies: {
    currency: Currency;
    summary: {
      capturedBookings: number;
      grossValue: number;
      brdrsFee: number;
      netBeforeAdjustments: number;
      completedRefunds: number;
      disputedNetHeld: number;
      availableNet: number;
    };
    transactions: {
      transactionReference: string;
      bookingReference: string;
      guestName: string;
      gross: number;
      fee: number;
      net: number;
      adjustment: string; // "None", "Refund requested", "Disputed net held", …
    }[];
  }[];
  payouts: {
    reference: string;
    currency: Currency;
    periodStart: string;
    periodEnd: string;
    netAmount: number;
    status: PayoutStatus;
  }[]; // TRANSACTIONS_PAYOUTS only
  cases: {
    reference: string;
    kind: CaseKind;
    bookingReference: string;
    guestName: string;
    amount: number;
    currency: Currency;
    status: CaseStatus;
  }[]; // REFUNDS_DISPUTES only
};

export function useReport(params: ReportParams) {
  return useQuery({
    queryKey: ["payments", "report", params],
    queryFn: () => api.get<Report>("/vendor/payments/reports", { query: params }),
    placeholderData: keepPreviousData,
  });
}

export function useExportReport() {
  return useMutation({
    mutationFn: async (params: ReportParams) =>
      saveFile(
        `report-${params.from}-to-${params.to}.csv`,
        await api.text("/vendor/payments/reports/export", { query: params }),
        "text/csv",
      ),
  });
}

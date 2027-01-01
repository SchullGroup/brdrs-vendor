"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { downloadCsv, saveFile } from "@/lib/csv";
import { LIVE } from "@/lib/live";
import type { Pagination, PaymentStatus } from "./bookings";
import { api } from "./client";
import { signedLinkRefresh, type FileLink, type NewFile } from "./files";

// Shapes from BRDRS-BACKEND vendorPaymentService. Dates are "YYYY-MM-DD" in the vendor's time
// zone, date-times are ISO, money is a plain number in `currency`.

export const currencyName = {
  NGN: "Nigerian naira",
  USD: "US dollars",
  GBP: "British pounds",
  EUR: "Euros",
  CAD: "Canadian dollars",
  GHS: "Ghanaian cedis",
  KES: "Kenyan shillings",
  RWF: "Rwandan francs",
  ZAR: "South African rand",
  XOF: "West African CFA francs",
  TTD: "Trinidad and Tobago dollars",
  JMD: "Jamaican dollars",
  BBD: "Barbadian dollars",
  XCD: "East Caribbean dollars",
};
export type Currency = keyof typeof currencyName;
const demoCurrencies: Currency[] = ["NGN", "USD", "GBP", "EUR"];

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

/** Why a payout came back, in words for the business. */
export type PayoutCameBack = { why: "NAME" | "CLOSED" | "NUMBER" | "OTHER"; says: string };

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
  held?: boolean; // BRDRS has stopped it for now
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
    sentAgainIn?: string | null; // the payout a failed one was added to, once the account was fixed
    held?: boolean;
    cameBack?: PayoutCameBack | null;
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
  held?: boolean;
  cameBack?: PayoutCameBack | null;
  takenOff?: { bookingReference: string | null; guestName: string | null; amount: number }[]; // refunds on bookings paid out earlier
  feeNote: string;
};

// One currency at a time: the one the business is settled in when left out.
export function usePayouts(page: number, limit: number, enabled = true, currency?: Currency) {
  return useQuery({
    enabled,
    queryKey: ["payments", "payouts", page, limit, currency],
    queryFn: () => api.get<PayoutList>("/vendor/payments/payouts", { query: { page, limit, currency } }),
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

// Every booking that has been paid for, and where its money is (BRDRS-BACKEND vendorMoney).
export type EarningState = "HELD" | "SCHEDULED" | "PAID" | "FAILED" | "DISPUTED";
export type Earning = {
  bookingId: string;
  bookingReference: string;
  guestName: string;
  what: string; // "Lagoon room, 2 nights"
  date: string;
  gross: number;
  fee: number;
  refunded: number;
  net: number;
  state: EarningState;
  releaseDate: string | null; // null while a dispute is open or payouts are on hold
  payoutReference: string | null;
};
export type Earnings = { currency: Currency; feeNote: string; earnings: Earning[] };
type EarningsPage = Earnings & { currencies: Currency[]; pagination: Pagination };

export function useEarnings(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["payments", "earnings"],
    queryFn: () => api.get<Earnings>("/vendor/payments/earnings"),
  });
}

/** Without `from` the backend leaves out bookings from more than 30 days ago, even ones that are still to be paid. */
export function useEarningsPage(params: { currency?: Currency; state?: EarningState; search?: string; page: number; limit: number }, enabled = true) {
  return useQuery({
    enabled: LIVE && enabled && !!params.currency,
    queryKey: ["payments", "earnings", params],
    queryFn: () => api.get<EarningsPage>("/vendor/payments/earnings", { query: { ...params, from: "2020-01-01" } }),
    placeholderData: keepPreviousData,
  });
}

export type MoneySums = { bookings: number; guestsPaid: number; refunded: number; fee: number; held: number; yours: number };
export type EarningsSummary = {
  currencies: {
    currency: Currency;
    total: MoneySums;
    periods: (MoneySums & { key: string })[]; // "2026-12", or the week's Monday
    listings: (MoneySums & { key: string; title: string })[];
    // Where the money is now, whatever the dates asked for.
    held: number;
    scheduled: number;
    disputed: number;
    failed: number;
    takenOff: number; // refunds given after a payout, already taken off `coming`
    coming: { on: string; amount: number; state: "HELD" | "SCHEDULED"; bookings: number }[];
  }[];
  feeNote: string;
};

/** Up to a year of it, by the day guests paid. */
export function useEarningsSummary(params: { from: string; to: string; by: "week" | "month" }, enabled = true) {
  return useQuery({
    enabled: LIVE && enabled,
    queryKey: ["payments", "earnings-summary", params],
    queryFn: () => api.get<EarningsSummary>("/vendor/payments/earnings/summary", { query: params }),
    placeholderData: keepPreviousData,
  });
}

export type MonthStatement = MoneySums & { month: string; currency: Currency; ready: boolean };

export function useStatements(months: number) {
  return useQuery({
    enabled: LIVE,
    queryKey: ["payments", "statements", months],
    queryFn: () => api.get<{ statements: MonthStatement[]; feeNote: string }>("/vendor/payments/statements", { query: { months } }),
  });
}

/** BRDRS's invoice for its commission in one month. */
export type Invoice = {
  number: string;
  month: string;
  final: boolean; // false while the month is still going
  currency: Currency;
  to: { name: string; taxNumber: string | null; email: string };
  lines: { what: string; amount: number }[];
  total: number;
  note: string;
};

export function useInvoice(month: string, currency: Currency) {
  return useQuery({
    queryKey: ["payments", "invoice", month, currency],
    queryFn: () => api.get<Invoice>(`/vendor/payments/invoices/${month}/${currency}`),
  });
}

export function useDownloadInvoice() {
  return useMutation({
    mutationFn: async ({ number, month, currency }: Invoice) =>
      saveFile(`${number}.csv`, await api.text(`/vendor/payments/invoices/${month}/${currency}/csv`), "text/csv"),
  });
}

/** The payout that came back and still needs its account fixed, if there is one. */
export const cameBack = (list: PayoutList | undefined) => list?.payouts.find((p) => p.status === "FAILED" && !p.sentAgainIn);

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
  walletPhone: string | null; // "••••6789"; the demo keeps the whole number
  isVerified: boolean; // set by BRDRS; any change to the account resets it
  verifiedAt: string | null;
  usableFrom?: string | null; // date-time: details changed not long ago aren't paid into before this
  label: string;
};

export type PayoutHold = { id: string; currency: Currency | null; byStaff: boolean; reason: string; createdAt: string }; // no currency: all of them

export type ScheduleInput = {
  schedule: PayoutSchedule;
  payoutDay: number; // WEEKLY: 1 (Monday) to 7 (Sunday). MONTHLY: 1 to 28. Unused for DAILY.
  settlementCurrency: Currency;
};

export type PayoutSettings = {
  schedule: ScheduleInput & { nextScheduledPayout: string };
  accounts: PayoutAccount[]; // one per currency: a bank account or a mobile-money wallet
  holds?: PayoutHold[]; // the ones still on
  currencyAccounts: { currency: Currency; linked: boolean; label: string | null }[]; // NGN, USD and any linked
  note: string;
};

export type PayoutAccountInput = (
  | { method: "BANK"; bankName: string; bankCode?: string; accountHolder: string; accountNumber: string }
  | { method: "MOBILE_MONEY"; mobileProvider: string; walletPhone: string; accountHolder: string }
) & { password?: string }; // the owner's own, asked for again. The demo doesn't.

const settingsKey = ["payments", "payout-settings"];

export function usePayoutSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => api.get<PayoutSettings>("/vendor/payments/payout-settings"),
  });
}

/** The money this business deals in: its first payout account's, or the one it asked to be paid in. Undefined while it loads. */
export function useHomeCurrency(): Currency | undefined {
  const { data, isError } = usePayoutSettings();
  return data ? (data.accounts[0]?.currency ?? data.schedule.settlementCurrency) : isError ? "NGN" : undefined;
}

/** Which currency a page shows, and the others to pick from. Money in different currencies is never added together. */
export function useCurrencyChoice() {
  const [picked, pick] = useState<Currency>();
  const home = useHomeCurrency();
  const settings = usePayoutSettings().data;
  const earned = useQuery({
    enabled: LIVE,
    queryKey: ["payments", "earned-in"],
    queryFn: () => api.get<EarningsPage>("/vendor/payments/earnings", { query: { limit: 1 } }),
    select: (d) => d.currencies,
  });
  if (!LIVE) return { currency: picked ?? home ?? ("NGN" as const), codes: demoCurrencies, pick };
  const paid = earned.data ?? [];
  const first = settings?.schedule.settlementCurrency ?? home; // what the owner asked to see first
  const usual = first && earned.isFetched ? (paid.includes(first) ? first : (paid[0] ?? first)) : undefined;
  const codes = [...new Set([...(usual ? [usual] : []), ...paid, ...(settings?.accounts.map((a) => a.currency) ?? [])])];
  return { currency: picked ?? usual, codes, pick };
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
    gcTime: 0, // the number isn't kept once the form has gone
    retry: false, // a bank that doesn't answer has already had half a minute
  });
}

// Links the currency's payout account, replacing the one it had.
export function useSavePayoutAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ currency, input }: { currency: Currency; input: PayoutAccountInput }) =>
      api.put<PayoutSettings>(`/vendor/payments/payout-accounts/${currency}`, input),
    gcTime: 0, // nor the number, nor the password
    // A new account can also set a payout that came back moving again.
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKey, settings);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["payments"], predicate: (q) => q.queryKey[1] !== "payout-settings" }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    },
  });
}

// Refused while the currency has payouts pending or processing.
export function useUnlinkPayoutAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ currency, password }: { currency: Currency; password?: string }) =>
      api.delete<PayoutSettings>(`/vendor/payments/payout-accounts/${currency}`, { body: password === undefined ? undefined : { password } }),
    gcTime: 0,
    onSuccess: (settings) => queryClient.setQueryData(settingsKey, settings),
  });
}

/** Stops payouts, in one currency or all of them, until the owner starts them again. */
export function useHolds() {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ["payments"] });
  return {
    place: useMutation({ mutationFn: (input: { reason: string; currency?: Currency }) => api.post("/vendor/payments/holds", input), onSuccess }),
    lift: useMutation({ mutationFn: (id: string) => api.delete(`/vendor/payments/holds/${id}`), onSuccess }),
  };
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
  openedAt?: string; // date-time
};

type CaseBase = CaseRow & {
  booking: { id: string; reference: string; date: string; what?: string };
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

export function useCases(
  params: {
    filter: "all" | "open" | "closed";
    kind?: CaseKind; // both when left out. The demo always lists both.
    branchId?: string; // every branch the user can see when left out
    page: number;
    limit: number;
  },
  enabled = true,
) {
  return useQuery({
    enabled,
    queryKey: ["payments", "cases", params],
    queryFn: () => api.get<CaseList>("/vendor/payments/cases", { query: params }),
    placeholderData: keepPreviousData,
  });
}

export function useCase(id: string) {
  return useQuery({
    enabled: id !== "",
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
    // Somebody else may have answered first, or the answer got through and the reply didn't.
    onError: () => queryClient.invalidateQueries({ queryKey: ["payments", "case", id] }),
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
      refunded?: number;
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

// One report for each of the given periods, for monthly statements.
export function useReports(periods: { from: string; to: string }[]) {
  return useQueries({
    queries: periods.map(({ from, to }) => {
      const params: ReportParams = { from, to, type: "TRANSACTIONS" };
      return { queryKey: ["payments", "report", params], queryFn: () => api.get<Report>("/vendor/payments/reports", { query: params }) };
    }),
  });
}

// Every payment taken in the period, one to a line, with a total line that adds them up.
export function useDownloadBookings() {
  return useMutation({
    mutationFn: async ({ fileName, from, to, currency, vendorId }: { fileName: string; from: string; to: string; currency: Currency; vendorId?: string }) => {
      const limit = 100;
      const list = (page: number) => api.get<TransactionList>("/vendor/payments/transactions", { query: { from, to, currency, page, limit }, vendorId });
      const first = await list(1);
      const rest = await Promise.all(Array.from({ length: first.pagination.totalPages - 1 }, (_, i) => list(i + 2)));
      // Money only on hold, or never taken, isn't part of a statement.
      const taken = [first, ...rest].flatMap((l) => l.transactions).filter((t) => t.net !== null);
      const row = (t: Transaction) => [t.gross, -(t.fee ?? 0), -t.refunded, -t.held, (t.net ?? 0) - t.held];
      const totals = taken.map(row).reduce((sum, r) => sum.map((n, i) => n + r[i]), [0, 0, 0, 0, 0]);
      downloadCsv(
        fileName,
        ["Date", "Booking", "Guest", "Currency", "Guest paid", "BRDRS fee", "Refunded", "On hold for a dispute", "Yours"],
        [...taken.reverse().map((t) => [t.date, t.bookingReference, t.guestName, t.currency, ...row(t)]), ["Total", `${taken.length} bookings`, "", currency, ...totals]],
      );
    },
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

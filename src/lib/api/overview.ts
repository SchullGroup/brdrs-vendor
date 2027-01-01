"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useCurrentBranch } from "./me";

// GET /vendor/overview (BRDRS-BACKEND vendorOverviewService.get). Dates are "YYYY-MM-DD", times "HH:mm".
export type Overview = {
  vendorName: string;
  branchName: string | null;
  today: string;
  todayLabel: string;
  bookingsToday: { count: number; guestsExpected: number }; // no-shows don't count
  requestsToReview: { count: number; individual: number; group: number };
  nextPayout: OverviewPayout | null; // null when there's none or the role can't see payments
  payoutInProgress: OverviewPayout | null; // the same payout as nextPayout
  nextPayouts?: OverviewPayout[]; // the next one in each currency; not in the demo
  needsDecision: {
    id: string;
    reference: string; // "SK-1048"
    guestName: string;
    type: "INDIVIDUAL" | "GROUP";
    date: string;
    startTime: string;
    partySize: number;
    actionLabel: string; // "Review request", "Review group"
  }[]; // the next 5 upcoming requests
  todaysBookings: {
    id: string;
    reference: string;
    guestName: string;
    startTime: string;
    partySize: number;
    status: "CONFIRMED" | "COMPLETED" | "NO_SHOW";
  }[];
  guestNotes: { bookingId: string; guestName: string; dietary: string | null; accessibility: string | null }[];
  canSeePayments: boolean;
};

export type OverviewPayout = {
  id: string;
  reference: string; // "PO-1002"
  amount: number; // net
  currency: string;
  status: "PENDING" | "PROCESSING";
  periodStart: string;
  periodEnd: string;
  date: string | null; // expected arrival while processing, else the scheduled date
  destination: string | null; // "GTBank · Sahara Kitchen Ltd · ending 4821 · NGN"
};

export function useOverview() {
  const branchId = useCurrentBranch()?.id;
  return useQuery({
    queryKey: ["overview", branchId],
    queryFn: () => api.get<Overview>("/vendor/overview", { query: { branchId } }),
  });
}

"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Pagination } from "./bookings";
import { api } from "./client";
import { useHomeCurrency, type Currency } from "./payments";

// Shapes from BRDRS-BACKEND vendorInsightsService.

export type Day = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";

// Confirmed and completed bookings, by booking date. Default period: the last four complete
// Monday–Sunday weeks.
export type Trends = {
  range: { from: string; to: string };
  timezone: string;
  currency: Currency;
  bookingVolume: { total: number; weeks: { weekStart: string; count: number }[]; caption: string };
  revenue: {
    total: number; // bookings in `currency` only, before fees and refunds
    currency: Currency;
    weeks: { weekStart: string; amount: number }[];
    caption: string;
  };
  peakDemand: {
    days: Day[]; // Monday first
    times: string[]; // "12:00", the branch's service times and any booked start time
    cells: number[][]; // [time][day]: bookings
    max: number;
    footnote: string;
    insight: { title: string; body: string; suggestion: string } | null; // null with no bookings
  };
  /* TODO(backend): not in the real API yet, so the page leaves this part out until it is. */
  reach?: {
    looked: number; // people who opened a listing
    checked: number; // of those, people who picked dates
    from: { place: string; bookings: number }[]; // where the people who booked live, biggest first
  };
};

export function useTrends(branchId: string | undefined) {
  const currency = useHomeCurrency();
  return useQuery({
    queryKey: ["insights", "trends", branchId, currency],
    enabled: !!currency,
    queryFn: () => api.get<Trends>("/vendor/insights/trends", { query: { branchId, currency } }),
  });
}

export type ReviewFilter = "all" | "needs-response" | "replied";

export type Review = {
  id: string;
  authorName: string;
  rating: number; // 1–5
  comment: string;
  createdAt: string;
  bookingReference: string | null;
  status: "REPLIED" | "NEEDS_RESPONSE";
  response: { text: string; respondedBy: string; respondedAt: string | null; editedAt: string | null } | null;
};

export type ReviewList = {
  summary: {
    average: number | null; // null with no reviews
    count: number;
    label: string; // "All time"
    distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
  };
  responseStatus: { awaitingReply: number; replied: number };
  reviews: Review[]; // newest first
  pagination: Pagination;
};

export function useReviews(params: { filter: ReviewFilter; rating?: number; page: number; limit: number }) {
  return useQuery({
    queryKey: ["insights", "reviews", params],
    queryFn: () => api.get<ReviewList>("/vendor/insights/reviews", { query: params }),
    placeholderData: keepPreviousData,
  });
}

// Posts a response, or replaces the one there is.
export function useRespondToReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, response }: { id: string; response: string }) =>
      api.put(`/vendor/insights/reviews/${id}/response`, { response }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insights", "reviews"] }),
  });
}

// Takes the response off the listing; the review needs a response again.
export function useDeleteReviewResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/vendor/insights/reviews/${id}/response`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insights", "reviews"] }),
  });
}

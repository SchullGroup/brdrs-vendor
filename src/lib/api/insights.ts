"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Pagination } from "./bookings";
import { LIVE } from "@/lib/live";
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
    bookings?: number; // how many `total` comes from. Left out in the demo, where it's all of them.
    others?: { currency: Currency; total: number; bookings: number }[];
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
  // Left out until somebody has opened a listing.
  reach?: {
    looked: number; // each time somebody opened a listing
    checked: number; // and each time somebody picked dates
    booked?: number; // bookings made in the same weeks. Left out in the demo.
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
  // From here down the demo has none.
  photos?: string[];
  listing?: { id: string; title: string } | null;
  reported?: { status: "OPEN" | "KEPT" | "HIDDEN"; reason: string; answer: string | null } | null; // we asked BRDRS to look at it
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

export function useReviews(params: { filter: ReviewFilter; rating?: number; topic?: string; page: number; limit: number }) {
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
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["insights", "reviews"] }),
  });
}

// Takes the response off the listing; the review needs a response again.
export function useDeleteReviewResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/vendor/insights/reviews/${id}/response`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["insights", "reviews"] }),
  });
}

// What guests write about, most mentioned first, with the average score of the reviews that mention it.
export const useReviewTopics = () =>
  useQuery({
    queryKey: ["insights", "reviews", "topics"],
    enabled: LIVE,
    queryFn: () => api.get<{ topics: { id: string; name: string; reviews: number; average: number }[] }>("/vendor/reviews/topics"),
  });

// Once for each review. It stays up until BRDRS decides.
export function useReportReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason, note }: { id: string; reason: string; note: string }) => api.post(`/vendor/reviews/${id}/report`, { reason, note }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["insights", "reviews"] }),
  });
}

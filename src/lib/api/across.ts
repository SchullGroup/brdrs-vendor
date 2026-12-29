"use client";

import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import type { BookingDetail, BookingList, BookingListItem } from "./bookings";
import { api } from "./client";
import type { PayoutList, Report } from "./payments";

// The same lists for several businesses at once: one request for each, naming the business.
// TODO(backend): one endpoint per list that takes the owner would save the extra requests.

const collect = <T>(ids: string[], results: UseQueryResult<T>[]) => ({
  each: results.flatMap((r, i) => (r.data ? [{ vendorId: ids[i], data: r.data }] : [])),
  isPending: results.some((r) => r.isPending),
  isError: results.some((r) => r.isError),
  refetch: () => results.forEach((r) => r.isError && r.refetch()),
});

export type AcrossBooking = BookingListItem & { vendorId: string; detail?: BookingDetail };

/** Requests and confirmed bookings between two dates, soonest first, each with its amount once that has loaded. */
export function useAcrossBookings(ids: string[], from: string, to: string) {
  const lists = collect(ids, useQueries({ queries: ids.map((vendorId) => ({ queryKey: ["bookings", "across", vendorId, from, to], queryFn: () => api.get<BookingList>("/vendor/bookings", { query: { from, to, limit: 100 }, vendorId }) })) }));
  const found = lists.each.flatMap((l) => l.data.bookings.filter((b) => b.status === "REQUESTED" || b.status === "CONFIRMED").map((b) => ({ ...b, vendorId: l.vendorId })));
  const details = useQueries({ queries: found.map((b) => ({ queryKey: ["bookings", "across", b.vendorId, b.id], queryFn: () => api.get<BookingDetail>(`/vendor/bookings/${b.id}`, { vendorId: b.vendorId }) })) });
  const bookings: AcrossBooking[] = found.map((b, i) => ({ ...b, detail: details[i]?.data })).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  return { ...lists, bookings };
}

export const useAcrossPayouts = (ids: string[]) =>
  collect(ids, useQueries({ queries: ids.map((vendorId) => ({ queryKey: ["payments", "across-payouts", vendorId], queryFn: () => api.get<PayoutList>("/vendor/payments/payouts", { query: { page: 1, limit: 12 }, vendorId }) })) }));

/** One report for each business and month. `months[i]` lines up with `periods[i]`. */
export function useAcrossReports(ids: string[], periods: { from: string; to: string }[]) {
  const asked = ids.flatMap((vendorId) => periods.map((p) => ({ vendorId, ...p })));
  const results = useQueries({ queries: asked.map(({ vendorId, from, to }) => ({ queryKey: ["payments", "across-report", vendorId, from, to], queryFn: () => api.get<Report>("/vendor/payments/reports", { query: { from, to, type: "TRANSACTIONS" }, vendorId }) })) });
  return {
    each: ids.map((vendorId, v) => ({ vendorId, months: periods.map((_, i) => results[v * periods.length + i]?.data) })),
    isPending: results.some((r) => r.isPending), isError: results.some((r) => r.isError), refetch: () => results.forEach((r) => r.isError && r.refetch()),
  };
}

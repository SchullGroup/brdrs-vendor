"use client";

import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import type { BookingDetail, BookingList, BookingListItem } from "./bookings";
import type { MonthStatement } from "./businesses";
import { api } from "./client";
import type { Currency, PayoutList, Report } from "./payments";

// Everything somebody runs, side by side. BRDRS answers for all of them at once (vendorBusinesses);
// the demo has no such address, so there it's one request for each business.

type Across<T> = { each: { vendorId: string; data: T }[]; isPending: boolean; isError: boolean; refetch: () => void };

function useAcross<T>(area: string, what: string, ids: string[], query?: Record<string, string>): Across<T> {
  const q = useQuery({ queryKey: [area, "across", what, query], queryFn: () => api.get<{ businesses: { vendorId: string; data: T }[] }>(`/vendor/across/${what}`, { query }), enabled: ids.length > 0 });
  return { each: q.data?.businesses.filter((b) => ids.includes(b.vendorId)) ?? [], isPending: q.isLoading, isError: q.isError, refetch: () => void q.refetch() };
}
const collect = <T>(ids: string[], results: UseQueryResult<T>[]): Across<T> => ({
  each: results.flatMap((r, i) => (r.data ? [{ vendorId: ids[i], data: r.data }] : [])),
  isPending: results.some((r) => r.isPending),
  isError: results.some((r) => r.isError),
  refetch: () => results.forEach((r) => r.isError && r.refetch()),
});

/** `detail` comes with the demo's only; connected, the row carries what the guest pays. */
export type AcrossBooking = BookingListItem & { vendorId: string; detail?: BookingDetail; totalAmount?: number; currency?: string };
const soonest = (a: AcrossBooking, b: AcrossBooking) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`);

/** Requests and confirmed bookings between two dates, soonest first. */
export const useAcrossBookings: (ids: string[], from: string, to: string) => Across<unknown> & { bookings: AcrossBooking[] } = LIVE
  ? (ids, from, to) => {
      const all = useAcross<{ bookings: AcrossBooking[] }>("bookings", "bookings", ids, { from, to });
      return { ...all, bookings: all.each.flatMap(({ vendorId, data }) => data.bookings.map((b) => ({ ...b, vendorId }))).sort(soonest) };
    }
  : (ids, from, to) => {
      const lists = collect(ids, useQueries({ queries: ids.map((vendorId) => ({ queryKey: ["bookings", "across", vendorId, from, to], queryFn: () => api.get<BookingList>("/vendor/bookings", { query: { from, to, limit: 100 }, vendorId }) })) }));
      const found = lists.each.flatMap((l) => l.data.bookings.filter((b) => b.status === "REQUESTED" || b.status === "CONFIRMED").map((b) => ({ ...b, vendorId: l.vendorId })));
      const details = useQueries({ queries: found.map((b) => ({ queryKey: ["bookings", "across", b.vendorId, b.id], queryFn: () => api.get<BookingDetail>(`/vendor/bookings/${b.id}`, { vendorId: b.vendorId }) })) });
      return { ...lists, bookings: found.map((b, i) => ({ ...b, detail: details[i]?.data })).sort(soonest) };
    };

export const useAcrossPayouts: (ids: string[]) => Across<PayoutList> = LIVE
  ? (ids) => useAcross<PayoutList>("payments", "payouts", ids)
  : (ids) => collect(ids, useQueries({ queries: ids.map((vendorId) => ({ queryKey: ["payments", "across-payouts", vendorId], queryFn: () => api.get<PayoutList>("/vendor/payments/payouts", { query: { page: 1, limit: 12 }, vendorId }) })) }));

/** What each business took in each month, after fees, refunds and anything on hold. `months[i]` lines up with `periods[i]`. */
type Taken = { currency: Currency; yours: number }[];
export const useAcrossEarnings: (ids: string[], periods: { from: string; to: string }[]) => Omit<Across<never>, "each"> & { each: { vendorId: string; months: (Taken | undefined)[] }[] } = LIVE
  ? (ids, periods) => {
      const all = useAcross<{ currencies: { currency: string; periods: ({ key: string } & Omit<MonthStatement, "month" | "currency" | "ready">)[] }[] }>("payments", "earnings", ids, { from: periods[0].from, to: periods[periods.length - 1].to, by: "month" });
      return { ...all, each: all.each.map(({ vendorId, data }) => ({ vendorId, months: periods.map((p) => data.currencies.flatMap((c) => c.periods.filter((m) => m.key === p.from.slice(0, 7)).map((m) => ({ currency: c.currency as Currency, yours: m.yours })))) })) };
    }
  : (ids, periods) => {
      const asked = ids.flatMap((vendorId) => periods.map((p) => ({ vendorId, ...p })));
      const results = useQueries({ queries: asked.map(({ vendorId, from, to }) => ({ queryKey: ["payments", "across-report", vendorId, from, to], queryFn: () => api.get<Report>("/vendor/payments/reports", { query: { from, to, type: "TRANSACTIONS" }, vendorId }) })) });
      const taken = (r?: Report) => r?.currencies.filter((c) => c.transactions.length).map((c) => ({ currency: c.currency, yours: c.summary.availableNet }));
      return { ...collect<Report>(asked.map((a) => a.vendorId), results), each: ids.map((vendorId, v) => ({ vendorId, months: periods.map((_, i) => taken(results[v * periods.length + i]?.data)) })) };
    };

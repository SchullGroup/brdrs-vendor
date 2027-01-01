"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import { api } from "./client";
import { useCan } from "./me";

// A listing's own days, and the calendars it shares with other booking sites
// (BRDRS-BACKEND vendorListingCalendar and vendorCalendars). Days are the listing's own dates.
// The keys start with "availability", so accepting a booking or closing the business refreshes them too.

export type OptionDay = {
  id: string; // a room, ticket, table or route
  name: string;
  price: number;
  total: number | null; // null when there's no limit
  booked: number; // at the busiest time that day
  closed: boolean;
};

export type ListingDay = {
  date: string;
  past: boolean;
  open: boolean;
  shared: boolean; // closed in Availability, for everything the business sells
  why: string; // why it's closed
  season: string;
  changed: boolean;
  total: number;
  booked: number;
  price: number;
  options: OptionDay[];
};

export type DayBooking = {
  bookingId: string | null;
  reference: string;
  name: string;
  option: string;
  units: number;
  guests: number;
  time: string | null;
  from: string | null;
  to: string | null; // the morning they leave
  status: "HELD" | "REQUESTED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW";
};

export type ListingDayDetail = ListingDay & {
  times: { time: string; name: string; ends: string; booked: number; left: number }[];
  bookings: DayBooking[];
};

// 100 days at most.
export const useListingDays = (id: string, from: string, to: string) =>
  useQuery({
    queryKey: ["availability", "listing", id, from, to],
    queryFn: () => api.get<{ currency: string; days: ListingDay[] }>(`/vendor/listings/${id}/calendar`, { query: { from, to } }),
    enabled: LIVE && id !== "",
    staleTime: 0, // prices and rooms change on other pages, and guests book all the time
  });

// Who is booked on one day, and how full each start time is. Needs bookings access.
export function useListingDay(id: string, date: string) {
  const can = useCan();
  return useQuery({
    queryKey: ["availability", "listing", id, date],
    queryFn: () => api.get<ListingDayDetail>(`/vendor/listings/${id}/calendar/${date}`),
    enabled: LIVE && date !== "" && can("BOOKINGS"),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}

// What isn't sent stays as it is. Null puts it back to what's usual.
export type DaysChange = {
  from: string;
  to: string;
  weekdays?: number[]; // 0 is Monday; left out for every day
  optionId?: string; // left out for the whole listing
  closed?: boolean | null;
  note?: string; // why it's closed; only the business sees it
  price?: number | null;
  quantity?: number | null;
};

function useCalendarMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  const again = () => queryClient.invalidateQueries({ queryKey: ["availability"] });
  // One that failed may mean something else changed first, but its message doesn't wait for the days to come back.
  return useMutation({ mutationFn, onSuccess: again, onError: () => void again() });
}

// One after the other when there are several, as they change the same days.
export const useChangeDays = (id: string) =>
  useCalendarMutation(async (changes: DaysChange[]) => {
    for (const change of changes) await api.put(`/vendor/listings/${id}/calendar`, change);
  });

export type CalendarFeed = {
  id: string;
  optionId: string | null; // set when it's only for one room
  name: string;
  url: string;
  state: "ON" | "CHECKING" | "FAILED";
  problem: string | null;
  checkedAt: string | null; // ISO date-time of the last time it could be read
};

export type CalendarClash = {
  id: string;
  listingId: string;
  sure: boolean; // there's only one of it, so it can't be both
  room: string;
  from: string;
  to: string; // the day after the last one
  reference: string;
  bookingId: string;
  guest: string;
  other: string; // the calendar's name
};

export type ListingCalendars = {
  link: { url: string; readAt: string | null };
  feeds: CalendarFeed[];
  clashes: CalendarClash[];
};

const whileChecking = (feeds?: CalendarFeed[]) => (feeds?.some((f) => f.state === "CHECKING") ? 2000 : false);

// optionId: the link for one room instead of the whole listing. The feeds are always all of them.
export function useListingCalendars(id: string, optionId?: string, on = true) {
  const can = useCan();
  return useQuery({
    queryKey: ["availability", "calendars", id, optionId],
    queryFn: () => api.get<ListingCalendars>(`/vendor/calendars/${id}`, { query: { optionId } }),
    enabled: LIVE && on && can("LISTING", "EDIT"),
    refetchInterval: (q) => whileChecking(q.state.data?.feeds),
  });
}

// Every connected calendar of the business, and what is booked in two places.
export function useAllFeeds() {
  const can = useCan();
  return useQuery({
    queryKey: ["availability", "calendars"],
    queryFn: () => api.get<{ feeds: (CalendarFeed & { listingId: string })[]; clashes: CalendarClash[] }>("/vendor/calendars"),
    enabled: LIVE && can("LISTING", "EDIT"),
    refetchInterval: (q) => whileChecking(q.state.data?.feeds),
  });
}

// The old link stops working at once.
export const useNewCalendarLink = (id: string) =>
  useCalendarMutation((optionId?: string) => api.post(`/vendor/calendars/${id}/link`, { optionId }));
export const useAddFeed = (id: string) =>
  useCalendarMutation((input: { name: string; url: string; optionId?: string }) => api.post(`/vendor/calendars/${id}/feeds`, input));
// Reads it again now, from another link if one is given.
export const useCheckFeed = () =>
  useCalendarMutation(({ id, url }: { id: string; url?: string }) => api.post(`/vendor/calendars/feeds/${id}/check`, { url }));
export const useRemoveFeed = () => useCalendarMutation((id: string) => api.delete(`/vendor/calendars/feeds/${id}`));
export const useSettleClash = () => useCalendarMutation((id: string) => api.delete(`/vendor/calendars/clashes/${id}`));

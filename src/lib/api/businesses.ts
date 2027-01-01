"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import { api } from "./client";
import type { ApplicationStanding } from "./joining";
import type { StaffRole } from "./staff";

// Shapes from BRDRS-BACKEND vendorBusinesses, vendorMoney and vendorTransfer.

export type BusinessRow = {
  id: string; // the application's own id until it is approved
  name: string;
  type: string | null;
  country: string | null; // "NG"
  city: string | null;
  img: string | null;
  role: StaffRole;
  standing: Exclude<ApplicationStanding, "withdrawn"> | "live" | "paused" | "paused-sent" | "reinstated" | "payout-rejected" | "payout-checking";
  break: { state: "paused" | "closing"; since: string; until: string | null } | null; // the owner's own
  pauseReason: string | null; // why BRDRS paused it
  paid: string | null; // "Sample Bank ending 4821", for those who may see it
  moving: { id: string; name: string; email: string } | null; // being handed to somebody
  applicationId: string | null;
};

export const useBusinessRows = () =>
  useQuery({ queryKey: ["businesses"], queryFn: () => api.get<{ businesses: BusinessRow[] }>("/vendor/businesses"), enabled: LIVE });

// Businesses they used to run ---------------------------------------------------------------------

export type PastBusiness = { id: string; name: string; how: "handed-over" | "closed"; on: string };
export type MonthStatement = { month: string; currency: string; ready: boolean; bookings: number; guestsPaid: number; refunded: number; fee: number; held: number; yours: number };

export const usePastBusinesses = () =>
  useQuery({ queryKey: ["businesses", "past"], queryFn: () => api.get<PastBusiness[]>("/vendor/businesses/past"), enabled: LIVE });
export const usePastStatements = (id: string) =>
  useQuery({ queryKey: ["businesses", "past", id], queryFn: () => api.get<{ name: string; statements: MonthStatement[] }>(`/vendor/businesses/past/${id}/statements`) });

// People ------------------------------------------------------------------------------------------

export type PeopleRow = { id: string; name: string; email: string; you: boolean; invited: boolean; roles: Record<string, StaffRole> };
type People = { businesses: { id: string; name: string }[]; people: PeopleRow[] };

export const usePeopleRows = (enabled = true) =>
  useQuery({ queryKey: ["people"], queryFn: () => api.get<People>("/vendor/people"), enabled: LIVE && enabled });

export function usePeopleActions() {
  const queries = useQueryClient();
  // Each change answers with everybody.
  const keep = (all: People) => { queries.setQueryData(["people"], all); void queries.invalidateQueries({ queryKey: ["staff"] }); };
  return {
    invite: (input: { name: string; email: string; roles: Record<string, StaffRole> }) => api.post<People>("/vendor/people", input).then(keep),
    setRole: (id: string, vendorId: string, role: StaffRole | null) => api.put<People>(`/vendor/people/${id}/roles/${vendorId}`, { role }).then(keep),
    remove: (id: string) => api.delete<People>(`/vendor/people/${id}`).then(keep),
  };
}

// Handing a business over -------------------------------------------------------------------------

export type Offer = {
  name: string;
  email: string;
  from: string;
  business: { name: string; type: string; city: string | null; country: string | null; img: string | null };
  bookingsToCome: number;
  reviews: number;
  hasAccount: boolean; // they already sign in to BRDRS with this email
};

export function useTransferActions(vendorId: string) {
  const queries = useQueryClient();
  const then = () => queries.invalidateQueries({ queryKey: ["businesses"] });
  return {
    ask: (input: { name: string; email: string }) => api.post("/vendor/transfers", input, { vendorId }).then(then),
    again: (id: string) => api.post(`/vendor/transfers/${id}/resend`, undefined, { vendorId }),
    cancel: (id: string) => api.delete(`/vendor/transfers/${id}`, { vendorId }).then(then),
  };
}

export const useOffer = (token: string) =>
  useQuery({ queryKey: ["offer", token], queryFn: () => api.get<Offer>(`/vendor/transfers/${encodeURIComponent(token)}`, { auth: false }), enabled: token !== "", staleTime: Infinity });
export const acceptOffer = (input: { token: string; firstName?: string; lastName?: string; password?: string }) =>
  api.post<{ vendorId: string; email: string; existingAccount: boolean }>("/vendor/transfers/accept", input, { auth: false });
export const declineOffer = (token: string) => api.post("/vendor/transfers/decline", { token }, { auth: false });

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TODAY } from "@/features/selling/lib";
import { LIVE } from "@/lib/live";
import { api } from "./client";

// Tables people ask for ---------------------------------------------------------------------------

// BRDRS-BACKEND account/requests.ts. Asking is free: no money is held, and a yes doesn't make a booking.
export type TableRequest = {
  id: string;
  number: string; // "RQ-U7QYTPC"
  status: "WAITING" | "YES" | "NO" | "CANCELLED";
  title: string; // "A table at Marbella Kitchen"
  branch: { id: string; name: string } | null;
  from: string; // the guest's name
  date: string;
  time: string | null;
  guests: number;
  facts: { label: string; value: string }[]; // "Occasion": "Birthday"
  note: string | null;
  answer: string | null;
  createdAt: string; // ISO date-time
};

// The ones already told yes leave out dinners that have been and gone.
export const useTableRequests = (status: "WAITING" | "YES") =>
  useQuery({
    queryKey: ["requests", "tables", status],
    queryFn: () => api.get<{ items: TableRequest[] }>("/vendor/requests", { query: { status, from: status === "YES" ? TODAY : undefined, limit: 100 } }),
    enabled: LIVE,
  });

// The guest is told by email and in the app. A no can follow a yes.
export function useAnswerTable(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { yes: boolean; message?: string }) => api.post<TableRequest>(`/vendor/requests/${id}/answer`, input),
    // Not waited for: the page says what happened before the request leaves the list.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["requests"] }),
  });
}

// Changes guests ask for --------------------------------------------------------------------------

// BRDRS-BACKEND orders/changes.ts
export type AskedChange = {
  id: string;
  kind: "DATES" | "TIME" | "SIZE" | "NAME" | "OTHER";
  status: "ASKED" | "OFFERED" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "EXPIRED";
  from: string | null;
  to: string | null; // the morning they'd leave
  words: string; // "New dates: Fri, 15 Jan 2027 to Wed, 20 Jan 2027.", or the guest's note for OTHER
  note: string | null;
  needsPrice: boolean; // a stay that gets longer or shorter
  createdAt: string; // ISO date-time
  booking: { id: string; reference: string; guestName: string; total: string; currency: string; title: string; option: string | null; from: string | null; to: string | null; time: string | null; guests: number };
};

export const useAskedChanges = () =>
  useQuery({
    queryKey: ["requests", "changes"],
    queryFn: () => api.get<{ changes: AskedChange[] }>("/vendor/bookings/changes", { query: { status: "ASKED", limit: 100 } }),
    enabled: LIVE,
  });

// A yes at the same price changes the booking now. At another price, the guest sees it and decides.
export function useAnswerChange(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { answer: "ACCEPT" | "DECLINE"; total?: number; reply?: string }) => api.post<{ status: AskedChange["status"] }>(`/vendor/bookings/changes/${id}/answer`, input),
    onSettled: () => {
      for (const key of ["requests", "bookings", "availability", "overview", "payments"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
}

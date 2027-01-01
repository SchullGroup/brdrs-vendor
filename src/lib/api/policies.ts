"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type Channel = "EMAIL" | "IN_APP" | "SMS";

// GET /vendor/policies (BRDRS-BACKEND vendorPolicyService). One policy for the whole vendor, not per branch.
export type Policies = {
  cancellation: {
    freeCancellationHours: number;
    lateCancellationChargePct: number;
    noShowChargePct: number;
    noShowGraceMinutes: number;
    customerPolicyText: string | null;
    suggestedPolicyText: string; // built from the saved settings
    showPolicyBeforeBooking: boolean;
  };
  group: {
    groupMinPartySize: number;
    groupFreeCancellationHours: number;
    groupLateCancellationChargePct: number;
  };
  confirmation: {
    confirmationEnabled: boolean;
    confirmationChannels: Channel[];
    confirmationMessage: string;
  };
  reminders: {
    reminderEnabled: boolean;
    reminderHoursBefore: number;
    reminderChannels: Channel[];
    reminderMessage: string;
  };
  note: string;
  // The choices the backend offers for each select.
  options: {
    cancellationHours: number[];
    chargePercents: number[];
    graceMinutes: number[];
    reminderHours: number[];
    channels: Channel[];
    placeholders: string[]; // "{first_name}"; messages may use only these
  };
};

// PUT takes any of these. The demo sends them all; connected, only the ones bookings follow.
export type PoliciesInput = Omit<Policies["cancellation"], "suggestedPolicyText"> &
  Omit<Policies["group"], "groupMinPartySize"> &
  Policies["confirmation"] &
  Policies["reminders"];

export function usePolicies() {
  return useQuery({
    queryKey: ["policies"],
    queryFn: () => api.get<Policies>("/vendor/policies"),
  });
}

export function useSavePolicies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<PoliciesInput>) => api.put<Policies>("/vendor/policies", input),
    onSuccess: (policies) => {
      queryClient.setQueryData(["policies"], policies);
      // Booking details show the reminder setting.
      return queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
}

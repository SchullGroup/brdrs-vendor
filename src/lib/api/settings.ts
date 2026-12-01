"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Pagination } from "./bookings";
import { api } from "./client";

// Shapes from BRDRS-BACKEND vendorSettingsService.

// Notification settings: vendor alerts for the signed-in staff member ---------------------------

export type AlertChannel = "IN_APP" | "EMAIL" | "SMS";
export type ChannelPrefs = Record<AlertChannel, boolean>;

export type NotificationSettings = {
  events: { key: string; label: string; channels: ChannelPrefs }[]; // in the order screen 23 lists them
  delivery: {
    email: string | null; // where email alerts go; the sign-in email unless changed
    smsPhone: string | null; // "+2348005550142"
    timeZone: string;
    urgentAlertsImmediate: boolean;
  };
  notes: { delivery: string; schedule: string; sms: string };
};

export type NotificationSettingsInput = {
  events: Record<string, ChannelPrefs>;
  delivery: NotificationSettings["delivery"];
};

const notificationsKey = ["settings", "notifications"];

export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () => api.get<NotificationSettings>("/vendor/settings/notifications"),
  });
}

export function useSaveNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NotificationSettingsInput) =>
      api.put<NotificationSettings>("/vendor/settings/notifications", input),
    onSuccess: (settings) => queryClient.setQueryData(notificationsKey, settings),
  });
}

// Support & agreement ----------------------------------------------------------------------------

export type SupportTopic =
  | "PAYMENTS_PAYOUTS"
  | "BOOKINGS"
  | "LISTING"
  | "VERIFICATION"
  | "ACCOUNT"
  | "TECHNICAL"
  | "OTHER";
export type SupportStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export type Agreement = {
  status: "ACTIVE" | "EXPIRED" | "TERMINATED";
  businessName: string;
  agreement: string; // "Vendor agreement v2.4"
  signedAt: string | null;
  renewalDate: string | null;
  signatory: string | null;
  documentUrl: string | null;
  note: string;
};

export type SupportRequestRow = {
  id: string;
  reference: string; // "VS-320"
  subject: string;
  topic: SupportTopic;
  relatedRef: string | null; // a booking, transaction or payout reference
  status: SupportStatus;
  createdAt: string;
  updatedAt: string;
};

export type SupportOverview = {
  contact: { email: string; phone: string | null; hours: string };
  agreement: Agreement | null; // null when there's none, or the user isn't the owner
  agreementVisible: boolean; // owners only
  recentRequests: SupportRequestRow[];
};

export type Attachment = { name: string; url: string; sizeBytes?: number };

export type SupportRequest = SupportRequestRow & {
  resolvedAt: string | null;
  messages: {
    id: string;
    authorType: "VENDOR" | "SUPPORT";
    authorName: string;
    body: string;
    attachments: Attachment[];
    createdAt: string;
  }[]; // oldest first
};

export function useSupportOverview() {
  return useQuery({
    queryKey: ["support", "overview"],
    queryFn: () => api.get<SupportOverview>("/vendor/support/overview"),
  });
}

// Every request, most recently updated first.
export function useSupportRequests(page: number, limit: number) {
  return useQuery({
    queryKey: ["support", "requests", page, limit],
    queryFn: () =>
      api.get<{ requests: SupportRequestRow[]; pagination: Pagination }>("/vendor/support/requests", {
        query: { page, limit },
      }),
    placeholderData: keepPreviousData,
  });
}

export function useSupportRequest(id: string) {
  return useQuery({
    queryKey: ["support", "request", id],
    queryFn: () => api.get<SupportRequest>(`/vendor/support/requests/${id}`),
  });
}

export type SupportRequestInput = {
  topic: SupportTopic;
  relatedRef?: string;
  subject: string;
  message: string;
  attachments?: Attachment[];
};

export function useCreateSupportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SupportRequestInput) => api.post<SupportRequest>("/vendor/support/requests", input),
    onSuccess: (request) => {
      queryClient.setQueryData(["support", "request", request.id], request);
      return queryClient.invalidateQueries({ queryKey: ["support"] });
    },
  });
}

// A reply reopens a resolved request.
export function useReplyToSupportRequest(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post<SupportRequest>(`/vendor/support/requests/${id}/messages`, { body }),
    onSuccess: (request) => {
      queryClient.setQueryData(["support", "request", id], request);
      return queryClient.invalidateQueries({ queryKey: ["support", "requests"] });
    },
  });
}

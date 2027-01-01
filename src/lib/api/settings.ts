"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import type { Pagination } from "./bookings";
import { api } from "./client";
import { signedLinkRefresh, type FileLink, type NewFile } from "./files";

// Shapes from BRDRS-BACKEND vendorSettingsService, vendorDetails, vendorPause and vendorApiKeys.

const useSetting = <T>(name: string, enabled = true, refetchInterval?: number) =>
  useQuery({ queryKey: ["settings", name], queryFn: () => api.get<T>(`/vendor/settings/${name}`), enabled: LIVE && enabled, refetchInterval });

// Saving one of these answers with how it stands now, so that goes straight on the screen.
function useSaveSetting<T, Input = void>(name: string, send: (input: Input) => Promise<T>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: (saved) => queryClient.setQueryData(["settings", name], saved) });
}

// Tax, insurance and house rules ------------------------------------------------------------------

export type TaxDetails = { name: string; number: string; email: string };
export const useTaxDetails = (enabled = true) => useSetting<TaxDetails>("tax", enabled);
export const useSaveTaxDetails = () =>
  useSaveSetting("tax", (input: TaxDetails) => api.put<TaxDetails>("/vendor/settings/tax", input));

export type Insurance =
  | { insured: false }
  | {
      insured: true;
      insurer: string; // "" when the certificate came with the application
      number: string;
      expiresOn: string | null;
      expired: boolean;
      file: FileLink | null;
    };
export type InsuranceInput = { insurer: string; number: string; expiresOn: string; file?: NewFile }; // no file keeps the one we have
// Owners only, like everything else on Documents.
export const useInsurance = (enabled: boolean) => useSetting<Insurance>("insurance", enabled, signedLinkRefresh);
export const useSaveInsurance = () =>
  useSaveSetting("insurance", (input: InsuranceInput | null) =>
    input ? api.put<Insurance>("/vendor/settings/insurance", input) : api.delete<Insurance>("/vendor/settings/insurance"),
  );

export type HouseRules = Partial<
  Record<"checkInFrom" | "checkOutBy" | "quietFrom" | "quietUntil" | "other", string> &
    Record<"smoking" | "pets" | "parties" | "children", boolean>
>;
export const useHouseRules = () => useSetting<HouseRules>("house-rules");
export const useSaveHouseRules = () =>
  useSaveSetting("house-rules", (input: HouseRules) => api.put<HouseRules>("/vendor/settings/house-rules", input));

// Taking a break, being paused by BRDRS, and leaving. Owners only ---------------------------------

export type PauseStatus = {
  state: "open" | "paused" | "closing";
  by: "VENDOR" | "BRDRS" | null;
  since: string | null;
  until: string | null; // the day it comes back by itself
  reason: string | null; // why BRDRS paused it
  answer: { text: string; sentAt: string; files: FileLink[] } | null; // what the business sent back
  closesOn: string | null;
  leaving: { bookings: number; cases: number; money: { currency: string; amount: number }[]; clear: boolean };
};
export type LeaveReason = "quiet" | "cost" | "hard" | "shut" | "other";

export const usePauseStatus = (enabled = true) => useSetting<PauseStatus>("pause", enabled, signedLinkRefresh);

export function usePauseActions() {
  const queryClient = useQueryClient();
  // Listings and places change with it, so everything on screen is asked for again.
  const act = async (path: string, body?: object) => {
    queryClient.setQueryData(["settings", "pause"], await api.post<PauseStatus>(`/vendor/settings/${path}`, body));
    void queryClient.invalidateQueries();
  };
  return {
    pause: (until?: string) => act("pause", { until }),
    open: () => act("open"),
    answer: (input: { text: string; files: NewFile[] }) => act("pause/answer", input),
    leave: (input: { name: string; password: string; reason: LeaveReason; note?: string }) => act("leave", input),
  };
}

// Keys for a business's own developer. Owners only -------------------------------------------------

export type ApiKeyScope = "listings" | "dates" | "bookings";
export type ApiKey = {
  id: string;
  name: string;
  last4: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

const apiKeysKey = ["settings", "api-keys"];
export const useApiKeys = (enabled: boolean) =>
  useQuery({ queryKey: apiKeysKey, queryFn: () => api.get<{ keys: ApiKey[] }>("/vendor/api-keys"), enabled: LIVE && enabled });

export function useApiKeyActions() {
  const queryClient = useQueryClient();
  return {
    // The only time the key itself is sent. Whoever asked shows it once; it isn't kept with the list.
    create: async (input: { name: string; scopes: ApiKeyScope[] }) => {
      const { key } = await api.post<ApiKey & { key: string }>("/vendor/api-keys", input);
      void queryClient.invalidateQueries({ queryKey: apiKeysKey });
      return key;
    },
    revoke: async (id: string) =>
      queryClient.setQueryData(apiKeysKey, await api.delete<{ keys: ApiKey[] }>(`/vendor/api-keys/${id}`)),
  };
}

// Notification settings: vendor alerts for the signed-in staff member ---------------------------

export type AlertChannel = "IN_APP" | "EMAIL" | "SMS";
export type ChannelPrefs = Record<AlertChannel, boolean>;

export type NotificationSettings = {
  events: { key: string; label: string; channels: ChannelPrefs }[]; // in the order screen 23 lists them
  delivery: {
    email: string | null; // where email alerts go; the sign-in email unless changed
    smsPhone: string | null; // "+2348005550142"
    timeZone: string;
  };
  notes: { delivery: string; schedule: string; sms: string };
  smsReady?: boolean; // whether BRDRS can send texts; the demo leaves it out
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

export type SupportRequest = SupportRequestRow & {
  resolvedAt: string | null;
  messages: {
    id: string;
    authorType: "VENDOR" | "SUPPORT";
    authorName: string;
    body: string;
    attachments: FileLink[];
    createdAt: string;
  }[]; // oldest first
};

export function useSupportOverview(enabled = true) {
  return useQuery({
    enabled,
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
    refetchInterval: signedLinkRefresh,
  });
}

export type SupportRequestInput = {
  topic: SupportTopic;
  relatedRef?: string;
  subject: string;
  message: string;
  attachments?: NewFile[];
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

// "Did this help?" under an article. One answer a person, which they can change.
export const sayIfHelpful = (article: string, yes: boolean) =>
  api.post("/account/feedback", { kind: "help", subject: `vendors/${article}`, yes });

// A reply reopens a resolved request.
export function useReplyToSupportRequest(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { body: string; attachments?: NewFile[] }) =>
      api.post<SupportRequest>(`/vendor/support/requests/${id}/messages`, input),
    onSuccess: (request) => {
      queryClient.setQueryData(["support", "request", id], request);
      return queryClient.invalidateQueries({ queryKey: ["support", "requests"] });
    },
  });
}

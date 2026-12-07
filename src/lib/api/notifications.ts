"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

// The bell: in-app alerts for the signed-in user (BRDRS-BACKEND notificationRepository
// .findByUserIdWithPagination, through /vendor/notifications). They belong to the user, not the
// business, so they can come from any business the user works for.

export type VendorNotification = {
  id: string;
  recipientId: string; // what the read call takes
  title: string;
  body: string;
  // A backend path: /bookings/:id, /payments/cases/:id, /payments/payouts/:id, /settings/support/:id,
  // /insights/reviews, /listing/verification, /payments/payout-settings or /settings/support.
  link: string | null;
  metadata: { vendorId?: string; event?: string } | null; // event: a notification settings key
  isRead: boolean;
  createdAt: string;
};

type NotificationList = { notifications: VendorNotification[]; total: number; page: number; limit: number; pages: number };

const listKey = ["notifications"];

// The newest 20, loaded while the bell's panel is open.
export function useNotifications(enabled: boolean) {
  return useQuery({
    queryKey: listKey,
    queryFn: () => api.get<NotificationList>("/vendor/notifications", { query: { page: 1, limit: 20 } }),
    enabled,
  });
}

// Both change the unread count on /vendor/me.
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: listKey }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
}

export function useMarkNotificationRead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (recipientId: string) => api.patch(`/vendor/notifications/${recipientId}/read`),
    onSuccess: refresh,
  });
}

export function useMarkAllNotificationsRead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api.patch("/vendor/notifications/read/all"),
    onSuccess: refresh,
  });
}

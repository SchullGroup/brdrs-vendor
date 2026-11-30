"use client";

import { createContext, use } from "react";
import { api } from "./client";

export type AccessArea = "BOOKINGS" | "LISTING" | "PAYMENTS" | "ACCOUNT";
export type AccessLevelCode = "NONE" | "VIEW" | "EDIT" | "FULL";

// GET /vendor/me: the dashboard shell (BRDRS-BACKEND vendorContextService.me).
export type VendorMe = {
  user: { id: string; firstName: string; lastName: string; email: string; photoUrl: string | null };
  vendor: {
    id: string;
    name: string;
    type: "RESTAURANT" | "HOTEL" | "TOUR";
    logoUrl: string | null;
    timezone: string; // IANA, e.g. "Africa/Lagos"
    status: "PENDING" | "ACTIVE" | "SUSPENDED";
  };
  staff: { id: string; role: "OWNER" | "MANAGER" | "FRONT_DESK" };
  permissions: { area: AccessArea; label: string; level: AccessLevelCode }[];
  branches: { id: string; name: string; status: "DRAFT" | "LIVE" | "PAUSED"; isMain: boolean; city: string | null }[]; // main first
  defaultBranchId: string | null;
  today: string; // "2026-10-09", in the vendor's time zone
  memberships: { vendorId: string; vendorName: string; role: VendorMe["staff"]["role"] }[];
  unreadNotifications: number;
};

export const meQuery = {
  queryKey: ["me"],
  queryFn: () => api.get<VendorMe>("/vendor/me"),
};

// AuthGate provides it once /vendor/me has loaded, so everything in the portal can rely on it.
export const MeContext = createContext<VendorMe | null>(null);

export function useMe() {
  const me = use(MeContext);
  if (!me) throw new Error("useMe must be used inside AuthGate");
  return me;
}

// There's no branch switcher, so the current branch is the user's first: the main branch when they can see it.
export function useCurrentBranch() {
  const me = useMe();
  return me.branches.find((b) => b.id === me.defaultBranchId) ?? null;
}

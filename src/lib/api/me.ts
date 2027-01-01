"use client";

import { createContext, use } from "react";
import { setToday } from "@/features/selling/lib";
import { LIVE } from "@/lib/live";
import { api } from "./client";
import { useWorkspace } from "./workspace";

export type AccessArea = "BOOKINGS" | "LISTING" | "PAYMENTS" | "ACCOUNT";
export type AccessLevelCode = "NONE" | "VIEW" | "EDIT" | "FULL";

// GET /vendor/me: the dashboard shell (BRDRS-BACKEND vendorContextService.me).
export type VendorMe = {
  user: { id: string; firstName: string; lastName: string; email: string; photoUrl: string | null };
  vendor: {
    id: string;
    name: string;
    type: "RESTAURANT" | "HOTEL" | "TOUR" | "SHOP" | "TRANSPORT" | "EVENTS";
    logoUrl: string | null;
    timezone: string; // IANA, e.g. "Africa/Lagos"
    status: "PENDING" | "ACTIVE" | "SUSPENDED";
    break?: { state: "paused" | "closing"; by: "VENDOR" | "BRDRS"; until: string | null } | null; // off sale for now; everybody on the team sees it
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
  queryFn: async () => {
    const me = await api.get<VendorMe>("/vendor/me");
    if (LIVE) setToday(me.today);
    return me;
  },
};

// AuthGate provides it once /vendor/me has loaded, so everything in the portal can rely on it.
export const MeContext = createContext<VendorMe | null>(null);

export function useMe() {
  const me = use(MeContext);
  if (!me) throw new Error("useMe must be used inside AuthGate");
  return me;
}

const levelRank: Record<AccessLevelCode, number> = { NONE: 0, VIEW: 1, EDIT: 2, FULL: 3 };

// can("PAYMENTS") or can("LISTING", "EDIT"): whether the user's role allows that level on an area.
// The same check the API makes (BRDRS-BACKEND vendorAccess), from /vendor/me → permissions.
export function useCan() {
  const { permissions } = useMe();
  return (area: AccessArea, min: AccessLevelCode = "VIEW") =>
    levelRank[permissions.find((p) => p.area === area)?.level ?? "NONE"] >= levelRank[min];
}

// The branch picked in the sidebar switcher, else the user's first: the main branch when they can see it.
// A picked branch that's gone (deleted, or access removed) falls back to the first.
export function useCurrentBranch() {
  const me = useMe();
  const { branchId } = useWorkspace();
  return me.branches.find((b) => b.id === branchId) ?? me.branches.find((b) => b.id === me.defaultBranchId) ?? null;
}

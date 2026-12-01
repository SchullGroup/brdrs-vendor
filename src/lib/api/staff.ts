"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { AccessLevelCode, VendorMe } from "./me";

// Shapes from BRDRS-BACKEND vendorStaffService. Only the owner can see and manage staff
// (ACCOUNT access); managers and front-desk staff get 403.

export type StaffRole = VendorMe["staff"]["role"];
export type EditableRole = Exclude<StaffRole, "OWNER">;

export type StaffMember = {
  id: string;
  name: string; // the invitee's email prefix until they accept, unless the inviter named them
  email: string;
  role: StaffRole;
  roleLabel: string; // "Front-desk"
  status: "INVITED" | "ACTIVE" | "DEACTIVATED";
  allBranches: boolean; // always true for the owner
  branches: { id: string; name: string }[]; // empty when allBranches
  lastActiveAt: string | null;
  invitedAt: string | null;
  inviteExpired: boolean; // invitations last 7 days
};

// Owner first.
export function useStaff() {
  return useQuery({
    queryKey: ["staff", "list"],
    queryFn: () => api.get<{ staff: StaffMember[] }>("/vendor/staff"),
    select: (data) => data.staff,
  });
}

export type RolePermissions = {
  roles: { role: StaffRole; label: string }[];
  permissions: {
    area: string;
    label: string; // "Bookings and availability"
    levels: Record<StaffRole, { level: AccessLevelCode; label: string }>;
  }[];
};

export function useRolePermissions() {
  return useQuery({
    queryKey: ["staff", "role-permissions"],
    queryFn: () => api.get<RolePermissions>("/vendor/staff/role-permissions"),
    staleTime: Infinity, // fixed by BRDRS
  });
}

// Staff changes also show on Locations (branch access, and managers cleared from branches).
function useStaffMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["staff"] }),
        queryClient.invalidateQueries({ queryKey: ["branches"] }),
      ]),
  });
}

// branchIds left out: unchanged. At least one branch when sent, and sending it ends "All branches".
export type StaffUpdate = { name?: string; role?: EditableRole; branchIds?: string[] };

export const useUpdateStaff = () =>
  useStaffMutation(({ id, input }: { id: string; input: StaffUpdate }) =>
    api.patch<StaffMember>(`/vendor/staff/${id}`, input),
  );

// No branchIds = every branch. emailSent is false when the invitation saved but the email failed.
export const useInviteStaff = () =>
  useStaffMutation((input: { email: string; role: EditableRole }) =>
    api.post<StaffMember & { emailSent: boolean }>("/vendor/staff/invite", input),
  );

export const useResendInvite = () =>
  useStaffMutation((id: string) => api.post<{ emailSent: boolean }>(`/vendor/staff/${id}/resend-invite`));

// Not the owner, and not yourself.
export const useDeactivateStaff = () =>
  useStaffMutation((id: string) => api.post<StaffMember>(`/vendor/staff/${id}/deactivate`));

// Only for people who had accepted their invitation; anyone else is invited again.
export const useReactivateStaff = () =>
  useStaffMutation((id: string) => api.post<StaffMember>(`/vendor/staff/${id}/reactivate`));

// Public: the link in the invitation email (/vendor/accept-invite?token=…).
export type Invitation = {
  vendorName: string;
  email: string;
  name: string;
  role: StaffRole;
  roleLabel: string;
  hasAccount: boolean; // a BRDRS account already uses this email, so no name or password is asked for
};

export function useInvitation(token: string) {
  return useQuery({
    queryKey: ["invitation", token],
    queryFn: () => api.get<Invitation>(`/vendor/invitations/${encodeURIComponent(token)}`, { auth: false }),
    enabled: token !== "",
  });
}

export type AcceptInvite = { token: string; firstName?: string; lastName?: string; password?: string };

export function useAcceptInvite() {
  return useMutation({
    mutationFn: (input: AcceptInvite) =>
      api.post<{ email: string; existingAccount: boolean; vendorName: string }>("/vendor/invitations/accept", input, {
        auth: false,
      }),
  });
}

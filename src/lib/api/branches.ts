"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { OpeningHoursRow } from "./listing";
import type { VendorMe } from "./me";

// Shapes from BRDRS-BACKEND vendorListingService (branchView) and vendorStaffService.branchAccess.

export type BranchStatus = "DRAFT" | "LIVE" | "PAUSED";
export type VerificationStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";

export type Branch = {
  id: string;
  name: string;
  isMain: boolean;
  streetAddress: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  openingHours: OpeningHoursRow[];
  status: BranchStatus; // LIVE only after publishing (Preview)
  verificationStatus: VerificationStatus; // follows the branch's documents (Verification)
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
  guestsPerSlot: number;
  managerStaffId: string | null;
  manager: { id: string; name: string } | null;
  useMainOfferings: boolean;
};

export type BranchInput = {
  name: string;
  streetAddress: string;
  city: string;
  country: string;
  openingHours: OpeningHoursRow[];
  guestsPerSlot: number;
  managerStaffId: string | null; // an active staff member with the Manager role
};

// Main branch first. Staff limited to some branches only get those.
export function useBranches() {
  return useQuery({
    queryKey: ["branches"],
    queryFn: () => api.get<{ branches: Branch[] }>("/vendor/branches"),
    select: (data) => data.branches,
  });
}

// Everything that shows a branch's name, address, hours or status.
function invalidateBranchData(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all(
    [["branches"], ["me"], ["profile"], ["verification"], ["preview"], ["overview"]].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

// Adds a branch (as a draft), or edits the one with `id`. Owner only for adding.
export function useSaveBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: BranchInput }) =>
      id ? api.patch<Branch>(`/vendor/branches/${id}`, input) : api.post<Branch>("/vendor/branches", input),
    onSuccess: () => invalidateBranchData(queryClient),
  });
}

// Refused with the list of blockers unless the branch is verified and has an address, hours,
// a photo and an active offering.
export function usePublishBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<Branch>(`/vendor/branches/${id}/publish`),
    onSuccess: () => invalidateBranchData(queryClient),
  });
}

// Takes a live branch offline (Paused). Publishing it again brings it back.
export function useUnpublishBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<Branch>(`/vendor/branches/${id}/unpublish`),
    onSuccess: () => invalidateBranchData(queryClient),
  });
}

// Owner only. Refused for the main branch, a branch that isn't a draft, or one with bookings.
export function useDeleteBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/vendor/branches/${id}`),
    onSuccess: () => invalidateBranchData(queryClient),
  });
}

export type BranchAccessMember = {
  id: string;
  name: string;
  role: VendorMe["staff"]["role"];
  roleLabel: string;
  allBranches: boolean; // always true for the owner
  branches: { id: string; name: string }[];
};

// Active staff only.
export function useBranchAccess() {
  return useQuery({
    queryKey: ["staff", "branch-access"],
    queryFn: () => api.get<{ staff: BranchAccessMember[] }>("/vendor/staff/branch-access"),
    select: (data) => data.staff,
  });
}

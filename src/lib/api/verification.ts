"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { signedLinkRefresh } from "./files";
import type { VerificationStatus } from "./branches";

// Shapes from BRDRS-BACKEND vendorListingService.getVerification. Every branch needs both documents;
// BRDRS approves or rejects them, and the branch's status follows.

export type DocumentType = "BUSINESS_LICENSE" | "TAX_ID";
export type DocumentStatus = "NOT_SUBMITTED" | "SUBMITTED" | "APPROVED" | "REJECTED";

export type RequiredDocument = {
  type: DocumentType;
  label: string;
  status: DocumentStatus;
  document: {
    id: string;
    fileName: string;
    fileUrl: string | null; // a signed link for a private document, null when none could be made
    isPrivate: boolean;
    fileSizeBytes: number | null;
    registrationNumber: string | null;
    uploadedAt: string;
    reviewedAt: string | null;
    reviewNote: string | null; // BRDRS's reason for a rejection
  } | null;
};

export type BranchVerification = {
  branchId: string;
  branchName: string;
  verificationStatus: VerificationStatus;
  approvedAt: string | null;
  message: string; // e.g. "Not verified. This branch stays a draft until BRDRS approves both documents."
  requiredDocuments: RequiredDocument[];
};

// What the owner sent when they joined, apart from the licence above and insurance. None can be replaced from here.
export type JoiningPaper = {
  id: string;
  label: string;
  fileName: string;
  fileUrl: string | null; // a signed link, null when none could be made
  status: "SENT" | "ACCEPTED" | "REFUSED";
  note: string | null; // why it was refused
  expiresOn: string | null;
  sentAt: string;
};

export type Verification = { branches: BranchVerification[]; papers?: JoiningPaper[]; approvalProcess: string }; // papers: owners only

// Every branch the user can see, main branch first.
export function useVerification() {
  return useQuery({
    queryKey: ["verification"],
    queryFn: () => api.get<Verification>("/vendor/verification"),
    refetchInterval: signedLinkRefresh,
  });
}

export type DocumentInput = {
  branchId: string;
  type: DocumentType;
  objectKey: string; // a private upload
  fileName: string; // must end in .pdf
  fileSizeBytes: number;
  registrationNumber?: string; // required for a business license
  confirmedValid: true;
};

// Replaces the branch's current document of that type. An approved branch stays approved unless the new one is turned down.
export function useSubmitDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DocumentInput) => api.post("/vendor/verification/documents", input),
    onSuccess: () =>
      Promise.all(
        [["verification"], ["branches"], ["me"], ["preview"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

import type {
  BookingStatus,
  BranchStatus,
  DocumentStatus,
  DocumentType,
  PayoutStatus,
  StaffRole,
  VerificationStatus,
} from "@/store/vendor-store";

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  scheduled: "Scheduled",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
};

export const bookingStatusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  group_request: "Group request",
  confirmed: "Confirmed",
  no_show: "No-show",
};

export const branchStatusLabel: Record<BranchStatus, string> = {
  live: "Live",
  draft: "Draft",
};

export const staffRoleLabel: Record<StaffRole, string> = {
  owner: "Owner",
  manager: "Manager",
  front_desk: "Front-desk",
};

export const documentTypeLabel: Record<DocumentType, string> = {
  business_license: "Business license",
  tax_id: "Tax ID",
};

export const documentStatusLabel: Record<DocumentStatus, string> = {
  not_submitted: "Not submitted",
  pending_review: "Pending review",
  approved: "Approved",
};

export const verificationStatusLabel: Record<VerificationStatus, string> = {
  approved: "Approved",
  awaiting_submission: "Awaiting submission",
  in_review: "In review",
};

import type { BookingStatus, BranchStatus, PayoutStatus, StaffRole } from "@/store/vendor-store";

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

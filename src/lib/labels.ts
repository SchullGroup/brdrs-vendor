import type {
  AccessLevel,
  AlertChannel,
  AlertEvent,
  Amenity,
  BookingStatus,
  BranchStatus,
  CaseStatus,
  Currency,
  DietaryTag,
  DiscoveryTag,
  DocumentStatus,
  DocumentType,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  PaymentStatus,
  PayoutFrequency,
  PayoutStatus,
  StaffMember,
  StaffRole,
  SupportRequest,
  VendorType,
  VerificationStatus,
  Weekday,
} from "@/store/vendor-store";

// In the order screen 23 lists them.
export const alertEventLabel: Record<AlertEvent, string> = {
  booking_request: "New booking requests",
  group_request: "Group booking requests",
  cancellation_reply: "Cancellations & reschedule replies",
  special_request: "Guest special requests",
  payout_update: "Payout updates",
  refund_dispute: "Refunds & disputes",
  new_review: "New reviews",
  verification_agreement: "Verification & agreement updates",
};

export const alertChannelLabel: Record<AlertChannel, string> = {
  inApp: "In-app",
  email: "Email",
  sms: "SMS",
};

export const supportStatusLabel: Record<SupportRequest["status"], string> = {
  open: "Open",
  resolved: "Resolved",
};

export const caseStatusLabel: Record<CaseStatus, string> = {
  requested: "Refund requested",
  refunded: "Refunded",
  declined: "Refund declined",
  response_due: "Response due",
  under_review: "Under review",
  accepted: "Dispute accepted",
};

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  completed: "Completed",
};

export const payoutFrequencyLabel: Record<PayoutFrequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

export const currencyLabel: Record<Currency, string> = {
  NGN: "Nigerian naira",
  USD: "US dollar",
};

export const bookingStatusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  group_request: "Group request",
  confirmed: "Confirmed",
  no_show: "No-show",
  declined: "Declined",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  authorized: "Authorized",
  captured: "Captured",
  released: "Released",
  disputed: "Disputed",
};

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  brdrs_wallet: "BRDRS wallet",
  card: "Card",
};

export const staffStatusLabel: Record<StaffMember["status"], string> = {
  active: "Active",
  invited: "Invited",
};

export const accessLevelLabel: Record<AccessLevel, string> = {
  full: "Full",
  edit: "Edit",
  view: "View",
  none: "No access",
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

export const vendorTypeLabel: Record<VendorType, string> = {
  restaurant: "Restaurant",
  lounge: "Lounge & bar",
  event_venue: "Event venue",
};

export const weekdayLabel: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export const weekdayShortLabel: Record<Weekday, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export const menuCategoryLabel: Record<MenuCategory, string> = {
  starter: "Starter",
  main_course: "Main course",
  set_menu: "Set menu",
  dessert: "Dessert",
  drinks: "Drinks",
};

export const menuItemStatusLabel: Record<MenuItem["status"], string> = {
  active: "Active",
  draft: "Draft",
};

// In the order screen 05 lists them.
export const dietaryTagLabel: Record<DietaryTag, string> = {
  vegetarian: "Vegetarian",
  gluten_free: "Gluten-free",
  spicy: "Spicy",
};

// In the order screen 03 lists them.
export const amenityLabel: Record<Amenity, string> = {
  step_free_access: "Step-free access",
  accessible_restroom: "Accessible restroom",
  high_chairs: "High chairs",
  outdoor_seating: "Outdoor seating",
  wifi: "Wi-Fi",
  parking: "Parking",
};

export const discoveryTagLabel: Record<DiscoveryTag, string> = {
  family_friendly: "Family-friendly",
  diaspora_owned: "Diaspora-owned",
  vegetarian_options: "Vegetarian options",
  halal_options: "Halal options",
  local_cuisine: "Local cuisine",
  live_music: "Live music",
};

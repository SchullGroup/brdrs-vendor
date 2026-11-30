import type { PayoutStatus } from "@/lib/api/payments";
import type {
  AlertChannel,
  AlertEvent,
  Amenity,
  CaseStatus,
  Currency,
  DiscoveryTag,
  SupportRequest,
  VendorType,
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
  PENDING: "Pending",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  FAILED: "Failed",
};

export const currencyLabel: Record<Currency, string> = {
  NGN: "Nigerian naira",
  USD: "US dollar",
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

import type { PayoutStatus } from "@/lib/api/payments";
import type {
  Amenity,
  DiscoveryTag,
  Weekday,
} from "@/store/vendor-store";

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  FAILED: "Failed",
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

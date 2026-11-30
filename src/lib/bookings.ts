import type { Booking } from "@/store/vendor-store";

// A mock booking's value. The payments screens use it until they're moved to the API.
export const total = (b: Booking) => b.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

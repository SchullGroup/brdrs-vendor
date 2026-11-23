import type { Review } from "@/store/vendor-store";

// The mean star rating; shown to one decimal place ("4.8"). NaN for no reviews.
export const averageRating = (reviews: Review[]) => reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

import { Suspense } from "react";
import { ReviewsPage } from "@/features/selling/reputation/Inbox";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReviewsPage />
    </Suspense>
  );
}

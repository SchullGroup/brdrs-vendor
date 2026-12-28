import { Suspense } from "react";
import { MarketingRequestPage } from "@/features/selling/grow/Marketing";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MarketingRequestPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { MarketingPage } from "@/features/selling/grow/Marketing";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MarketingPage />
    </Suspense>
  );
}

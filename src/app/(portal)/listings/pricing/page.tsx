import { Suspense } from "react";
import { PricingPage } from "@/features/selling/listings/Pricing";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PricingPage />
    </Suspense>
  );
}

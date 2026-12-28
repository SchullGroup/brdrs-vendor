import { Suspense } from "react";
import { EarningsPage } from "@/features/selling/payments/Earnings";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <EarningsPage />
    </Suspense>
  );
}

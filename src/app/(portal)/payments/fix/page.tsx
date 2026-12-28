import { Suspense } from "react";
import { FixPayoutPage } from "@/features/selling/payments/Fix";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <FixPayoutPage />
    </Suspense>
  );
}

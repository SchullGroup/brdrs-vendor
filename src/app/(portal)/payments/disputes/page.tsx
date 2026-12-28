import { Suspense } from "react";
import { DisputesPage } from "@/features/selling/payments/Disputes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DisputesPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { Refunds } from "@/components/payments/refunds-disputes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Refunds />
    </Suspense>
  );
}

import { Suspense } from "react";
import { DisputePage } from "@/features/selling/payments/Disputes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DisputePage />
    </Suspense>
  );
}

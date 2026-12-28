import { Suspense } from "react";
import { AwardsPage } from "@/features/selling/reputation/Awards";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AwardsPage />
    </Suspense>
  );
}

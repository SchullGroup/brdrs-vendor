import { Suspense } from "react";
import { RewardsPage } from "@/features/selling/grow/Rewards";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RewardsPage />
    </Suspense>
  );
}

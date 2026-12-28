import { Suspense } from "react";
import { BoostResultsPage } from "@/features/selling/grow/Boost";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BoostResultsPage />
    </Suspense>
  );
}

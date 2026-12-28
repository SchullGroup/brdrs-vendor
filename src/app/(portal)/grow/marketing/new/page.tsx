import { Suspense } from "react";
import { NewMarketingPage } from "@/features/selling/grow/Marketing";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewMarketingPage />
    </Suspense>
  );
}

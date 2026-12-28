import { Suspense } from "react";
import { LivePage } from "@/features/selling/listings/Outcomes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LivePage />
    </Suspense>
  );
}

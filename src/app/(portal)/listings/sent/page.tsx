import { Suspense } from "react";
import { SentPage } from "@/features/selling/listings/Outcomes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SentPage />
    </Suspense>
  );
}

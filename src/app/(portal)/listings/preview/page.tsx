import { Suspense } from "react";
import { PreviewPage } from "@/features/selling/listings/Outcomes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PreviewPage />
    </Suspense>
  );
}

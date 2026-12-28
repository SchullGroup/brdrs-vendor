import { Suspense } from "react";
import { PausePage } from "@/features/selling/listings/Pause";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PausePage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { BoostPage } from "@/features/selling/grow/Boost";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BoostPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { NewBoostPage } from "@/features/selling/grow/Boost";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewBoostPage />
    </Suspense>
  );
}

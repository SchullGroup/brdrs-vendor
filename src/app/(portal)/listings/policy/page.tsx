import { Suspense } from "react";
import { PolicyPage } from "@/features/selling/listings/Policy";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PolicyPage />
    </Suspense>
  );
}

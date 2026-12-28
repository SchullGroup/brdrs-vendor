import { Suspense } from "react";
import { NewListingPage } from "@/features/selling/listings/New";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewListingPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { SetupPage } from "@/features/selling/listings/Setup";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SetupPage />
    </Suspense>
  );
}

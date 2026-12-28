import { Suspense } from "react";
import { ChangesPage } from "@/features/selling/listings/Outcomes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ChangesPage />
    </Suspense>
  );
}

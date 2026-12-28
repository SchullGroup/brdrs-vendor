import { Suspense } from "react";
import { ManagePage } from "@/features/selling/listings/Manage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ManagePage />
    </Suspense>
  );
}

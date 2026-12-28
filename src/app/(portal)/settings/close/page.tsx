import { Suspense } from "react";
import { ClosePage } from "@/features/selling/settings/Close";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ClosePage />
    </Suspense>
  );
}

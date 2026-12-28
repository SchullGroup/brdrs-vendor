import { Suspense } from "react";
import { Apply } from "@/features/joining/apply";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Apply />
    </Suspense>
  );
}

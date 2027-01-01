import { Suspense } from "react";
import { Support } from "@/components/settings/support";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Support />
    </Suspense>
  );
}

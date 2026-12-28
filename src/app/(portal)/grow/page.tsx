import { Suspense } from "react";
import { IdeasPage } from "@/features/selling/grow/Ideas";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <IdeasPage />
    </Suspense>
  );
}

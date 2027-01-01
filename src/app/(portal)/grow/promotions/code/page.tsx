import { Suspense } from "react";
import { NewCodePage } from "@/features/selling/grow/Codes";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewCodePage />
    </Suspense>
  );
}

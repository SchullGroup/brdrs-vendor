import { Suspense } from "react";
import { AskPage } from "@/features/selling/reputation/Ask";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AskPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { StatementsPage } from "@/features/selling/payments/Statements";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StatementsPage />
    </Suspense>
  );
}

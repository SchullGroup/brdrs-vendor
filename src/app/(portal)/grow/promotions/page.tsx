import { Suspense } from "react";
import { PromotionsPage } from "@/features/selling/grow/Promotions";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PromotionsPage />
    </Suspense>
  );
}

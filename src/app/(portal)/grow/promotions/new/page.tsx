import { Suspense } from "react";
import { NewPromotionPage } from "@/features/selling/grow/Promotions";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewPromotionPage />
    </Suspense>
  );
}

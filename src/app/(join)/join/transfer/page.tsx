import type { Metadata } from "next";
import { Suspense } from "react";
import { OfferPage } from "@/features/joining/offer";

export const metadata: Metadata = { title: "A business for you · BRDRS" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OfferPage />
    </Suspense>
  );
}

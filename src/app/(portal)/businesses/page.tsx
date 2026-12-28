import type { Metadata } from "next";
import { Suspense } from "react";
import { AllBusinesses } from "@/features/joining/all";

export const metadata: Metadata = { title: "Your businesses · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AllBusinesses />
    </Suspense>
  );
}

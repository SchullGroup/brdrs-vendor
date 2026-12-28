import type { Metadata } from "next";
import { Suspense } from "react";
import { Claim } from "@/features/joining/claim";

export const metadata: Metadata = { title: "Claim your listing · BRDRS" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Claim />
    </Suspense>
  );
}

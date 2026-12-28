import type { Metadata } from "next";
import { Suspense } from "react";
import { Transfer } from "@/features/joining/leave";

export const metadata: Metadata = { title: "Transfer a business · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Transfer />
    </Suspense>
  );
}

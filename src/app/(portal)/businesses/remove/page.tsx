import type { Metadata } from "next";
import { Suspense } from "react";
import { Remove } from "@/features/joining/leave";

export const metadata: Metadata = { title: "Remove a business · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Remove />
    </Suspense>
  );
}

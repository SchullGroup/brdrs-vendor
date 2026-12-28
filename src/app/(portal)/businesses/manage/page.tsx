import type { Metadata } from "next";
import { Suspense } from "react";
import { Manage } from "@/features/joining/manage";

export const metadata: Metadata = { title: "Manage a business · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Manage />
    </Suspense>
  );
}

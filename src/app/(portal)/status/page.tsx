import type { Metadata } from "next";
import { Suspense } from "react";
import { StatusPage } from "@/features/joining/status";

export const metadata: Metadata = { title: "Your status · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StatusPage />
    </Suspense>
  );
}

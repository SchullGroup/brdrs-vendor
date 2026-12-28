import type { Metadata } from "next";
import { Suspense } from "react";
import { Sent } from "@/features/joining/sent";

export const metadata: Metadata = { title: "Application sent · BRDRS" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Sent />
    </Suspense>
  );
}

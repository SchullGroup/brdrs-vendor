import type { Metadata } from "next";
import { Suspense } from "react";
import { Team } from "@/features/joining/team";

export const metadata: Metadata = { title: "People · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Team />
    </Suspense>
  );
}

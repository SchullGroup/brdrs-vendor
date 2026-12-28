import type { Metadata } from "next";
import { Suspense } from "react";
import { Banners } from "@/features/joining/banner";

export const metadata: Metadata = { title: "Account banners · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Banners />
    </Suspense>
  );
}

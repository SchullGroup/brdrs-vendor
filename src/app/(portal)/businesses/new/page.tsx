import type { Metadata } from "next";
import { Suspense } from "react";
import { AddBusiness } from "@/features/joining/add";

export const metadata: Metadata = { title: "Add a business · BRDRS Vendor" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AddBusiness />
    </Suspense>
  );
}

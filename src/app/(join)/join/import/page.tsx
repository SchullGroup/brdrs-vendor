import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportListings } from "@/features/joining/import-listings";

export const metadata: Metadata = { title: "Import your listings · BRDRS" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ImportListings />
    </Suspense>
  );
}

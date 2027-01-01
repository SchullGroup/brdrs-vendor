import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NewBoostPage } from "@/features/selling/grow/Boost";
import { LIVE } from "@/lib/live";

export default function Page() {
  if (LIVE) redirect("/grow");
  return (
    <Suspense fallback={null}>
      <NewBoostPage />
    </Suspense>
  );
}

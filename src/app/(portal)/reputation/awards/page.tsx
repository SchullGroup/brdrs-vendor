import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AwardsPage } from "@/features/selling/reputation/Awards";
import { LIVE } from "@/lib/live";

export default function Page() {
  if (LIVE) redirect("/reputation");
  return (
    <Suspense fallback={null}>
      <AwardsPage />
    </Suspense>
  );
}

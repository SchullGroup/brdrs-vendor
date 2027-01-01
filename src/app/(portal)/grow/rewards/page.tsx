import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RewardsPage } from "@/features/selling/grow/Rewards";
import { LIVE } from "@/lib/live";

export default function Page() {
  if (LIVE) redirect("/grow");
  return (
    <Suspense fallback={null}>
      <RewardsPage />
    </Suspense>
  );
}

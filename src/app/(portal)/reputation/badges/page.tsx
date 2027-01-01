import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BadgesPage } from "@/features/selling/reputation/Badges";
import { LIVE } from "@/lib/live";

export default function Page() {
  if (LIVE) redirect("/reputation");
  return (
    <Suspense fallback={null}>
      <BadgesPage />
    </Suspense>
  );
}

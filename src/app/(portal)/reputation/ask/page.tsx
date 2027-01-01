import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AskPage } from "@/features/selling/reputation/Ask";
import { LIVE } from "@/lib/live";

export default function Page() {
  if (LIVE) redirect("/reputation");
  return (
    <Suspense fallback={null}>
      <AskPage />
    </Suspense>
  );
}

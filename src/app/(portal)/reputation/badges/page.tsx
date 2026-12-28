import { Suspense } from "react";
import { BadgesPage } from "@/features/selling/reputation/Badges";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BadgesPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { HelpPage } from "@/features/selling/help/Centre";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <HelpPage />
    </Suspense>
  );
}

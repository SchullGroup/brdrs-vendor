import { Suspense } from "react";
import { ConnectionsPage } from "@/features/selling/settings/Connections";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ConnectionsPage />
    </Suspense>
  );
}

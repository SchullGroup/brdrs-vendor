import { Suspense } from "react";
import { ApiKeysPage } from "@/features/selling/settings/ApiKeys";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ApiKeysPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { ListingsPage } from "@/features/selling/listings/Overview";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ListingsPage />
    </Suspense>
  );
}

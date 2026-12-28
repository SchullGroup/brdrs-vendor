import { Suspense } from "react";
import { NoShowPage } from "@/features/selling/bookings/Trouble";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NoShowPage />
    </Suspense>
  );
}

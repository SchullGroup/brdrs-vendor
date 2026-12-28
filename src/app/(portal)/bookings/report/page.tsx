import { Suspense } from "react";
import { ReportGuestPage } from "@/features/selling/bookings/Trouble";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReportGuestPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { RequestsPage } from "@/features/selling/bookings/Requests";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequestsPage />
    </Suspense>
  );
}

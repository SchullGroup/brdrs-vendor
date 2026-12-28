import { Suspense } from "react";
import { RequestPage } from "@/features/selling/bookings/Requests";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequestPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { ReschedulePage } from "@/components/bookings/reschedule";

// The id is a search param, not a [id] segment, as on the details page.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReschedulePage />
    </Suspense>
  );
}

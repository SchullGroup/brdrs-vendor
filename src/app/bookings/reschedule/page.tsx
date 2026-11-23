import { Suspense } from "react";
import { ReschedulePage } from "@/components/bookings/reschedule";
import { RequestTime } from "@/components/shell/request-time";

// The id is a search param, not a [id] segment, as on the details page.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequestTime>
        <ReschedulePage />
      </RequestTime>
    </Suspense>
  );
}

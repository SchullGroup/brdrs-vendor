import { Suspense } from "react";
import { AvailabilityPage } from "@/components/bookings/availability";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <AvailabilityPage />
      </RequestTime>
    </Suspense>
  );
}

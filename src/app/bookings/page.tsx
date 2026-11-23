import { Suspense } from "react";
import { Bookings } from "@/components/bookings/bookings";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Bookings />
      </RequestTime>
    </Suspense>
  );
}

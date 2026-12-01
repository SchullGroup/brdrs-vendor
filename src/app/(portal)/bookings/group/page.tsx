import { Suspense } from "react";
import { GroupBookingPage } from "@/components/bookings/group-booking";

// The id is a search param, not a [id] segment, as on the details page.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <GroupBookingPage />
    </Suspense>
  );
}

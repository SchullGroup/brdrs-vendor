import { Suspense } from "react";
import { Reviews } from "@/components/insights/reviews";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Reviews />
      </RequestTime>
    </Suspense>
  );
}

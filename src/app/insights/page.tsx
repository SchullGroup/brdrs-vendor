import { Suspense } from "react";
import { Insights } from "@/components/insights/insights";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Insights />
      </RequestTime>
    </Suspense>
  );
}

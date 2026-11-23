import { Suspense } from "react";
import { Support } from "@/components/settings/support";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Support />
      </RequestTime>
    </Suspense>
  );
}

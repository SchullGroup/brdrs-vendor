import { Suspense } from "react";
import { PayoutSettings } from "@/components/payments/payout-settings";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <PayoutSettings />
      </RequestTime>
    </Suspense>
  );
}

import { Suspense } from "react";
import { Payouts } from "@/components/payments/payouts";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Payouts />
      </RequestTime>
    </Suspense>
  );
}

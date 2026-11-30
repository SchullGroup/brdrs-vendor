import { Suspense } from "react";
import { RefundsDisputes } from "@/components/payments/refunds-disputes";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <RefundsDisputes />
      </RequestTime>
    </Suspense>
  );
}

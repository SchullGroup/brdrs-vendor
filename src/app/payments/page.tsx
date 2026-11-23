import { Suspense } from "react";
import { Transactions } from "@/components/payments/transactions";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <Transactions />
      </RequestTime>
    </Suspense>
  );
}

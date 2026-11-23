import { Suspense } from "react";
import { FinancialReports } from "@/components/payments/financial-reports";
import { RequestTime } from "@/components/shell/request-time";

export default function Page() {
  return (
    <Suspense>
      <RequestTime>
        <FinancialReports />
      </RequestTime>
    </Suspense>
  );
}

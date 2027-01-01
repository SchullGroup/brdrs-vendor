"use client";

import { Loaded, Split } from "@/components/parts";
import { useCurrentBranch } from "@/lib/api/me";
import { useOverview } from "@/lib/api/overview";
import { NeedsDecision } from "./needs-decision";
import { PayoutInProgress } from "./payout-in-progress";
import { QuickActions } from "./quick-actions";
import { TodaysBookings } from "./todays-bookings";

export function OverviewContent() {
  const overview = useOverview();
  const branchId = useCurrentBranch()?.id;
  return (
    <Loaded query={overview} what="today’s work">
      {(data) => (
        <>
          <TodaysBookings overview={data} branchId={branchId} />
          <Split
            aside={
              <>
                {data.canSeePayments && <PayoutInProgress payouts={data.nextPayouts ?? (data.nextPayout ? [data.nextPayout] : [])} />}
                <QuickActions />
              </>
            }
          >
            <NeedsDecision items={data.needsDecision} requests={data.requestsToReview.count} />
          </Split>
        </>
      )}
    </Loaded>
  );
}

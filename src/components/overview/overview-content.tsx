"use client";

import { errorMessage } from "@/lib/api/client";
import { useOverview } from "@/lib/api/overview";
import { NeedsDecision } from "./needs-decision";
import { PayoutInProgress } from "./payout-in-progress";
import { QuickActions } from "./quick-actions";
import { SummaryCards } from "./summary-cards";
import { TodaysBookings } from "./todays-bookings";

export function OverviewContent() {
  const overview = useOverview();

  if (overview.isPending) {
    return (
      <p role="status" className="mt-6 text-[15px] text-muted">
        Loading today&apos;s work…
      </p>
    );
  }

  if (overview.isError) {
    return (
      <div role="alert" className="mt-6 rounded-lg border border-line bg-white p-6">
        <p className="text-[15px]">{errorMessage(overview.error, "We couldn't load the overview.")}</p>
        <button
          type="button"
          onClick={() => overview.refetch()}
          className="mt-4 rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle"
        >
          Try again
        </button>
      </div>
    );
  }

  const data = overview.data;
  return (
    <>
      <SummaryCards overview={data} />
      {/* Two columns only from 1400px: below that the tables don't fit beside the 340px column. */}
      <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <NeedsDecision items={data.needsDecision} />
          <TodaysBookings bookings={data.todaysBookings} />
        </div>
        <div className="flex flex-col gap-5">
          <QuickActions />
          {data.payoutInProgress && <PayoutInProgress payout={data.payoutInProgress} />}
        </div>
      </div>
    </>
  );
}

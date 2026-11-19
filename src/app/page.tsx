import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { NeedsDecision } from "@/components/overview/needs-decision";
import { PayoutInProgress } from "@/components/overview/payout-in-progress";
import { QuickActions } from "@/components/overview/quick-actions";
import { OverviewSubtitle } from "@/components/overview/subtitle";
import { SummaryCards } from "@/components/overview/summary-cards";
import { TodaysBookings } from "@/components/overview/todays-bookings";

// The mock store's dates are relative to today, so render them per request.
async function RequestTime({ children }: { children: React.ReactNode }) {
  await io();
  return children;
}

export default function Page() {
  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Overview</h1>
          <OverviewSubtitle />
        </div>
        <Link
          href="/bookings"
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          View bookings
        </Link>
      </div>

      <Suspense>
        <RequestTime>
          <SummaryCards />
          {/* Two columns only from 1400px: below that the tables don't fit beside the 340px column. */}
          <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_340px]">
            <div className="flex min-w-0 flex-col gap-5">
              <NeedsDecision />
              <TodaysBookings />
            </div>
            <div className="flex flex-col gap-5">
              <QuickActions />
              <PayoutInProgress />
            </div>
          </div>
        </RequestTime>
      </Suspense>
    </>
  );
}

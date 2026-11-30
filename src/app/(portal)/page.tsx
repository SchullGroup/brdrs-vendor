import Link from "next/link";
import { OverviewContent } from "@/components/overview/overview-content";
import { OverviewSubtitle } from "@/components/overview/subtitle";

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

      <OverviewContent />
    </>
  );
}

"use client";

import Link from "next/link";
import { formatShortDate, formatTime } from "@/lib/format";
import { pendingRequests, type PendingStatus } from "@/lib/bookings";
import { useVendorStore } from "@/store/vendor-store";
import { bookingHref } from "@/components/bookings/status";

const actionLabel: Record<PendingStatus, string> = {
  requested: "Review request",
  group_request: "Review group",
};

export function NeedsDecision() {
  const bookings = useVendorStore((s) => s.bookings);
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const items = pendingRequests(bookings, branchId);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Needs your decision</h2>
        <Link href="/bookings" className="text-sm font-medium text-brand hover:underline">
          All requests
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="mt-5 text-sm text-muted">No requests waiting for a decision.</p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px] min-[1400px]:table-fixed">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">When</th>
                <th className="px-4 py-3 font-normal">Party</th>
                <th className="px-4 py-3 font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                >
                  <td className="col-span-2 md:px-4 md:py-3.5">
                    {item.name}
                    <br />
                    {item.id}
                  </td>
                  <td className="whitespace-nowrap md:px-4 md:py-3.5">
                    {formatShortDate(item.startsAt)} · {formatTime(item.startsAt)}
                  </td>
                  <td className="md:px-4 md:py-3.5">
                    {item.partySize} {item.partySize === 1 ? "guest" : "guests"}
                  </td>
                  <td className="col-span-2 pt-1 md:px-4 md:py-3.5">
                    <Link
                      href={bookingHref(item)}
                      className="block rounded-md border border-line px-4 py-2 text-center font-medium whitespace-nowrap hover:bg-subtle md:inline-block"
                    >
                      {actionLabel[item.status]}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

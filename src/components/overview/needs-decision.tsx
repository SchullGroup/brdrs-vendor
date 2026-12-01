"use client";

import Link from "next/link";
import type { Overview } from "@/lib/api/overview";
import { formatShortDate } from "@/lib/format";

// Group Trip bookings have their own page (screen 14), as in bookingHref.
const requestHref = ({ id, type }: Overview["needsDecision"][number]) =>
  type === "GROUP" ? `/bookings/group?id=${id}` : `/bookings/details?id=${id}`;

export function NeedsDecision({ items }: { items: Overview["needsDecision"] }) {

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
                    {item.guestName}
                    <br />
                    {item.reference}
                  </td>
                  <td className="whitespace-nowrap md:px-4 md:py-3.5">
                    {formatShortDate(item.date)} · {item.startTime}
                  </td>
                  <td className="md:px-4 md:py-3.5">
                    {item.partySize} {item.partySize === 1 ? "guest" : "guests"}
                  </td>
                  <td className="col-span-2 pt-1 md:px-4 md:py-3.5">
                    <Link
                      href={requestHref(item)}
                      className="block rounded-md border border-line px-4 py-2 text-center font-medium whitespace-nowrap hover:bg-subtle md:inline-block"
                    >
                      {item.actionLabel}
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

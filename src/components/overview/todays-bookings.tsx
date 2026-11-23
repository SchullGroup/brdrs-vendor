"use client";

import { todaysBookings } from "@/lib/bookings";
import { formatTime } from "@/lib/format";
import { bookingStatusLabel } from "@/lib/labels";
import { useVendorStore } from "@/store/vendor-store";

export function TodaysBookings() {
  const all = useVendorStore((s) => s.bookings);
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const bookings = todaysBookings(all, branchId);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Today&apos;s bookings</h2>

      {bookings.length === 0 ? (
        <p className="mt-5 text-sm text-muted">No bookings today.</p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px] min-[1400px]:table-fixed">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Time</th>
                <th className="px-4 py-3 font-normal">Guests</th>
                <th className="px-4 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {bookings.map((booking) => (
                <tr
                  key={booking.id}
                  className="grid grid-cols-3 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                >
                  <td className="col-span-3 md:px-4 md:py-[18px]">
                    {booking.name} · <span className="whitespace-nowrap">{booking.id}</span>
                  </td>
                  <td className="md:px-4 md:py-[18px]">{formatTime(booking.startsAt)}</td>
                  <td className="md:px-4 md:py-[18px]">
                    {booking.partySize}
                    {/* No column header on the card, so say what the number is. */}
                    <span className="md:hidden"> {booking.partySize === 1 ? "guest" : "guests"}</span>
                  </td>
                  <td
                    className={`text-sm md:px-4 md:py-[18px] ${booking.status === "confirmed" ? "text-success" : ""}`}
                  >
                    {bookingStatusLabel[booking.status]}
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

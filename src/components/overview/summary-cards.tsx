"use client";

import { formatMoney, formatShortDate } from "@/lib/format";
import { pendingRequests, todaysBookings } from "@/lib/bookings";
import { payoutStatusLabel } from "@/lib/labels";
import { useVendorStore } from "@/store/vendor-store";

function Card({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-6 py-6">
      <p className="text-[15px] text-muted">{label}</p>
      <p className="mt-4 text-2xl leading-none font-semibold xl:text-[30px]">{value}</p>
      <p className="mt-5 text-sm text-muted">{note}</p>
    </div>
  );
}

export function SummaryCards() {
  const bookings = useVendorStore((s) => s.bookings);
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const payout = useVendorStore((s) => s.overview.payout);
  const today = todaysBookings(bookings, branchId);
  // No-shows aren't expected any more.
  const guests = today.filter((b) => b.status === "confirmed").reduce((sum, b) => sum + b.partySize, 0);
  const requests = pendingRequests(bookings, branchId);
  const group = requests.filter((b) => b.status === "group_request").length;

  return (
    <div className="mt-6 grid gap-5 md:grid-cols-3">
      <Card
        label="Bookings today"
        value={String(today.length)}
        note={`${guests} ${guests === 1 ? "guest" : "guests"} expected`}
      />
      <Card
        label="Requests to review"
        value={String(requests.length)}
        note={`${requests.length - group} individual · ${group} group`}
      />
      <Card
        label={`Next payout · ${formatShortDate(payout.expectedOn)}`}
        value={formatMoney(payout.amount)}
        note={`${payoutStatusLabel[payout.status]} to ${payout.bankName}`}
      />
    </div>
  );
}

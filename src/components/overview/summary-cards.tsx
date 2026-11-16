"use client";

import { formatMoney, formatShortDate } from "@/lib/format";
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
  const { bookingsToday, requestsToReview, payout } = useVendorStore((s) => s.overview);
  const guests = bookingsToday.guestsExpected;

  return (
    <div className="mt-6 grid gap-5 md:grid-cols-3">
      <Card
        label="Bookings today"
        value={String(bookingsToday.count)}
        note={`${guests} ${guests === 1 ? "guest" : "guests"} expected`}
      />
      <Card
        label="Requests to review"
        value={String(requestsToReview.individual + requestsToReview.group)}
        note={`${requestsToReview.individual} individual · ${requestsToReview.group} group`}
      />
      <Card
        label={`Next payout · ${formatShortDate(payout.expectedOn)}`}
        value={formatMoney(payout.amount)}
        note={`${payoutStatusLabel[payout.status]} to ${payout.bankName}`}
      />
    </div>
  );
}

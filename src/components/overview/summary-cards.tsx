"use client";

import type { Overview, OverviewPayout } from "@/lib/api/overview";
import { formatMoney, formatShortDate } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

function Card({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-6 py-6">
      <p className="text-[15px] text-muted">{label}</p>
      <p className="mt-4 text-2xl leading-none font-semibold xl:text-[30px]">{value}</p>
      <p className="mt-5 text-sm text-muted">{note}</p>
    </div>
  );
}

// The destination reads "GTBank · Sahara Kitchen Ltd · ending 4821 · NGN"; the card has room for the bank only.
const payoutNote = (payout: OverviewPayout) => {
  const status = payoutStatusLabel[payout.status.toLowerCase() as Lowercase<OverviewPayout["status"]>];
  return payout.destination ? `${status} to ${payout.destination.split(" · ")[0]}` : status;
};

export function SummaryCards({ overview }: { overview: Overview }) {
  const { bookingsToday: today, requestsToReview: requests, nextPayout: payout } = overview;

  return (
    <div className="mt-6 grid gap-5 md:grid-cols-3">
      <Card
        label="Bookings today"
        value={String(today.count)}
        note={`${today.guestsExpected} ${today.guestsExpected === 1 ? "guest" : "guests"} expected`}
      />
      <Card
        label="Requests to review"
        value={String(requests.count)}
        note={`${requests.individual} individual · ${requests.group} group`}
      />
      {payout && (
        <Card
          label={payout.date ? `Next payout · ${formatShortDate(payout.date)}` : "Next payout"}
          value={formatMoney(payout.amount, payout.currency)}
          note={payoutNote(payout)}
        />
      )}
    </div>
  );
}

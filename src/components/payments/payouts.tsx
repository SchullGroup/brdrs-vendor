"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { at } from "@/components/bookings/status";
import { Failed, Group, Loaded, Pager, Split, bankOf } from "@/components/parts";
import { useFixed } from "@/features/selling/payments/data";
import { Btn, Empty, Lines, Notice, Page, Sheet, Status, Table, Timeline, type Tone } from "@/kit/kit";
import { useMe } from "@/lib/api/me";
import {
  useDownloadStatement,
  usePayout,
  usePayouts,
  type PayoutDetail,
  type PayoutList,
  type PayoutStatus,
  type PayoutSummary,
} from "@/lib/api/payments";
import { formatDateRange, formatLongDate, formatMoney } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";

const pageSize = 20;
const payoutTone: Record<PayoutStatus, Tone> = { PENDING: "warn", PROCESSING: "info", COMPLETED: "good", FAILED: "bad" };

type Row = PayoutList["payouts"][number];

export function Payouts() {
  const [page, setPage] = useState(1);
  const list = usePayouts(page, pageSize);
  const [open, setOpen] = useState<Row | null>(null);
  const statement = useDownloadStatement();
  const fixed = useFixed();

  return (
    <Page title="Payouts" intro="The money we send to your bank, and the bookings inside it." actions={<Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn>}>
      <Loaded query={list} what="your payouts">
        {(data) => {
          const { pending, processing, lastCompleted } = data.summary;
          const failed = fixed ? undefined : data.payouts.find((p) => p.status === "FAILED");
          return (
            <>
              {failed && (
                <Notice tone="bad" title={`${formatMoney(failed.netAmount, failed.currency)} came back from your bank`} actions={<Btn small kind="white" to="/payments/fix">Fix payout details</Btn>}>
                  Payout {failed.reference}. The money is safe with us. Check the account it goes to and we’ll send it again.
                </Notice>
              )}
              <Split
                aside={
                  <>
                    {processing && pending && <Small title="Goes out next" payout={pending} />}
                    {lastCompleted && <Small title="Last one paid" payout={lastCompleted} />}
                    <Group title="Need a full month?">
                      <p className="mb-4 leading-relaxed text-(--soft)">Statements add up every booking, fee and refund for the month.</p>
                      <Btn kind="soft" to="/payments/statements">See statements</Btn>
                    </Group>
                  </>
                }
              >
                <Next payout={processing ?? pending} />
                <Group title="Every payout" note={data.note}>
                  <Failed error={statement.error} fallback="We couldn’t download the statement. Try again." />
                  <div className="k-card flush">
                    <Table
                      label="Payouts"
                      rows={data.payouts}
                      keyOf={(p) => p.id}
                      onOpen={setOpen}
                      empty={<Empty mood="waiting" title="No payouts yet">Your first one appears here once a guest has been and gone.</Empty>}
                      columns={[
                        { head: "Payout", cell: (p) => <><b>{p.reference}</b><small>{formatDateRange(p.periodStart, p.periodEnd)}</small></> },
                        { head: "Status", cell: (p) => <Status tone={payoutTone[p.status]}>{payoutStatusLabel[p.status]}</Status> },
                        { head: "Amount", end: true, cell: (p) => <b>{formatMoney(p.netAmount, p.currency)}</b> },
                      ]}
                    />
                  </div>
                  <Pager label="Payout pages" page={page} totalPages={data.pagination.totalPages} onPage={setPage} />
                </Group>
              </Split>
            </>
          );
        }}
      </Loaded>

      <Sheet
        side
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `Payout ${open.reference}` : ""}
        actions={
          open && (
            <>
              <Btn busy={statement.isPending} onClick={() => statement.mutate({ id: open.id, reference: open.reference })}>
                <Download aria-hidden />
                Download CSV
              </Btn>
              {open.status === "FAILED" && !fixed && <Btn kind="soft" to="/payments/fix">Fix payout details</Btn>}
            </>
          )
        }
      >
        {open && <SelectedPayout id={open.id} />}
      </Sheet>
    </Page>
  );
}

const when = (p: PayoutSummary) =>
  p.completedAt ? `Paid ${formatLongDate(p.completedAt)}` : p.expectedAt ? `Expected ${formatLongDate(p.expectedAt)}` : p.scheduledFor ? `Goes out ${formatLongDate(p.scheduledFor)}` : "No date yet";

function Next({ payout }: { payout: PayoutSummary | null }) {
  if (!payout) {
    return (
      <Group title="Nothing scheduled">
        <p className="mb-4 max-w-[52ch] leading-relaxed text-(--soft)">Money joins a payout once a booking has been and gone. Your earnings show what’s still to come.</p>
        <Btn kind="soft" to="/payments/earnings">See your earnings</Btn>
      </Group>
    );
  }
  return (
    <section aria-label="Next payout">
      <p className="font-display text-[clamp(44px,6.4vw,76px)] leading-[0.95] font-extrabold tracking-[-0.055em] tabular-nums">{formatMoney(payout.amount, payout.currency)}</p>
      <p className="mt-4 text-lg leading-relaxed">
        <b className="font-semibold">{when(payout)}</b>
        {payout.destination && <span className="text-(--soft)"> to {bankOf(payout.destination)}</span>}
      </p>
      <p className="mt-1 text-(--soft)">For bookings from {formatDateRange(payout.periodStart, payout.periodEnd)}. Payout {payout.reference}.</p>
    </section>
  );
}

const Small = ({ title, payout }: { title: string; payout: PayoutSummary }) => (
  <Group title={title}>
    <Lines
      rows={[
        { label: "Payout", value: payout.reference },
        { label: "Bookings from", value: formatDateRange(payout.periodStart, payout.periodEnd) },
        { label: payout.completedAt ? "Paid" : "Goes out", value: when(payout).replace(/^(Paid|Expected|Goes out) /, "") },
      ]}
      total={{ label: "Amount", value: formatMoney(payout.amount, payout.currency) }}
    />
  </Group>
);

function SelectedPayout({ id }: { id: string }) {
  const detail = usePayout(id);
  return <Loaded query={detail} what="this payout">{(p) => <PayoutDetails p={p} />}</Loaded>;
}

function PayoutDetails({ p }: { p: PayoutDetail }) {
  const timeZone = useMe().vendor.timezone;
  const { queuedAt, processingAt, expectedAt, completedAt, scheduledFor } = p.transferProgress;
  const money = (amount: number) => formatMoney(amount, p.currency);
  // What the fee and the net don't explain is money that went back to guests.
  const back = p.grossAmount - p.feeAmount - p.netAmount;

  return (
    <div className="k-form gap-8">
      <div>
        <Status tone={payoutTone[p.status]}>{payoutStatusLabel[p.status]}</Status>
        <p className="font-display mt-4 text-[44px] leading-none font-extrabold tracking-[-0.045em] tabular-nums">{money(p.netAmount)}</p>
        <p className="mt-2.5 text-(--soft)">{formatDateRange(p.periodStart, p.periodEnd)}{p.destination && `, to ${bankOf(p.destination)}`}</p>
      </div>

      <Lines
        rows={[
          { label: "Guests paid", value: money(p.grossAmount) },
          { label: `BRDRS fee${p.feeRatePercent ? ` (${p.feeRatePercent}%)` : ""}`, value: money(-p.feeAmount) },
          ...(back > 0 ? [{ label: "Refunds", value: money(-back) }] : []),
        ]}
        total={{ label: "You receive", value: money(p.netAmount) }}
      />

      <Group title="Where it’s got to">
        <Timeline
          items={[
            queuedAt ? { title: "Put together", note: at(queuedAt, timeZone), state: "done" } : { title: "Put together", note: scheduledFor ? `Goes out ${formatLongDate(scheduledFor)}` : undefined, state: "now" },
            processingAt
              ? { title: "Sent to your bank", note: at(processingAt, timeZone), state: "done" }
              : { title: "Sent to your bank", note: queuedAt && scheduledFor ? formatLongDate(scheduledFor) : undefined, state: queuedAt && p.status === "PENDING" ? "now" : undefined },
            p.status === "FAILED"
              ? { title: "Your bank sent it back", note: "The money is safe with us.", state: "now" }
              : completedAt
                ? { title: "In your account", note: at(completedAt, timeZone), state: "done" }
                : { title: "In your account", note: expectedAt ? `Expected ${formatLongDate(expectedAt)}` : undefined, state: p.status === "PROCESSING" ? "now" : undefined },
          ]}
        />
      </Group>

      {p.transactions.length > 0 && (
        <Group title={`${p.transactions.length} ${p.transactions.length === 1 ? "booking" : "bookings"} inside it`}>
          <Lines rows={p.transactions.map((t) => ({ label: `${t.guestName}, ${t.bookingReference}`, value: t.net === null ? "" : money(t.net) }))} />
        </Group>
      )}
      <p className="text-sm text-(--soft)">{p.feeNote}</p>
    </div>
  );
}

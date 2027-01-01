"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AmountInput, Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Pager, Split } from "@/components/parts";
import { ViewOnlyNote } from "@/components/shell/access";
import { KitLink } from "@/kit/link";
import { Btn, Confirm, Empty, Lines, Notice, Page, Pills, RowLink, Sheet, Status, type Tone } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
import { useCan, useCurrentBranch } from "@/lib/api/me";
import { useCase, useCaseAction, useCases, type CaseDetail, type CaseStatus } from "@/lib/api/payments";
import { currencySign, formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { tooSoon } from "@/lib/tooSoon";

// Disputes have their own pages: /payments/disputes.

type Refund = Extract<CaseDetail, { kind: "REFUND" }>;

const pageSize = 20;
const words: Partial<Record<CaseStatus, { name: string; tone: Tone }>> = {
  REQUESTED: { name: "Needs your answer", tone: "warn" },
  REFUNDED: { name: "Refunded", tone: "good" },
  DECLINED: { name: "Declined", tone: "plain" },
};
const RefundStatus = ({ of }: { of: CaseStatus }) => <Status tone={words[of]?.tone ?? "plain"}>{words[of]?.name ?? of}</Status>;

export function Refunds() {
  const id = useSearchParams().get("id");
  return id ? <RefundPage key={id} id={id} /> : <RefundList />;
}

function RefundList() {
  const branchId = useCurrentBranch()?.id;
  const [which, setWhich] = useState<"open" | "closed">("open");
  const [page, setPage] = useState(1);
  const list = useCases({ filter: which, kind: LIVE ? "REFUND" : undefined, branchId, page, limit: pageSize });

  return (
    <Page title="Refunds" intro="Guests who have asked for money back, and what you decided.">
      <Pills
        label="Show"
        value={which}
        onPick={(next) => {
          setWhich(next);
          setPage(1);
        }}
        items={[{ id: "open", name: "Waiting for you" }, { id: "closed", name: "Settled" }]}
      />
      <Loaded query={list} what="your refunds">
        {(data) => {
          // The demo lists refunds and disputes together.
          const refunds = data.cases.filter((c) => c.kind === "REFUND");
          const disputes = data.cases.length - refunds.length;
          return (
            <div>
              {refunds.length === 0 ? (
                which === "open" ? (
                  <Empty mood="happy" title="No refunds to answer">When a guest asks for money back, it shows up here for you to agree or decline.</Empty>
                ) : (
                  <Empty title="Nothing settled yet">Refunds you give or decline are kept here.</Empty>
                )
              ) : (
                <div className="k-card flush [&>.k-row-link:first-child]:shadow-none">
                  {refunds.map((c) => (
                    <RowLink
                      key={c.id}
                      to={`/payments/refunds?id=${c.id}`}
                      title={c.guestName}
                      note={`${c.reason}. Booking ${c.bookingReference}`}
                      end={<span className="grid justify-items-end gap-1.5"><b className="tabular-nums">{formatMoney(c.amount, c.currency)}</b>{which === "closed" && <RefundStatus of={c.status} />}</span>}
                    />
                  ))}
                </div>
              )}
              <Pager label="Refund pages" page={page} totalPages={data.pagination.totalPages} onPage={setPage} />
              {(LIVE || disputes > 0) && (
                <p className="mt-6 text-(--soft)">
                  {LIVE ? "A guest who doesn’t agree with your answer can ask us to decide." : "Looking for something a guest raised with their bank?"} <KitLink to="/payments/disputes" className="k-link">See your disputes</KitLink>
                </p>
              )}
            </div>
          );
        }}
      </Loaded>
    </Page>
  );
}

const back = { to: "/payments/refunds", label: "Refunds" };

function RefundPage({ id }: { id: string }) {
  const detail = useCase(id);
  if (!detail.data && detail.error instanceof ApiError && [400, 404].includes(detail.error.status)) {
    return (
      <Page back={back} title="Refund">
        <Empty mood="lost" title="We can’t find that refund" actions={<Btn to="/payments/refunds">See all refunds</Btn>}>Check the link in your email, or open it from the list.</Empty>
      </Page>
    );
  }
  if (!detail.data) return <Page back={back} title="Refund"><Loaded query={detail} what="this refund">{() => null}</Loaded></Page>;
  // An old link can point at a dispute, which lives on its own page.
  if (detail.data.kind === "DISPUTE") {
    return (
      <Page back={back} title="This one is a dispute">
        <Empty title={`${detail.data.guestName} went to their bank`} actions={<Btn to={`/payments/dispute?id=${detail.data.id}`}>Open the dispute</Btn>}>
          Disputes are answered on their own page.
        </Empty>
      </Page>
    );
  }
  return <OneRefund refund={detail.data} />;
}

function OneRefund({ refund }: { refund: Refund }) {
  const canDecide = useCan()("PAYMENTS", "FULL");
  const first = refund.guestName.split(" ")[0];
  const money = (n: number) => formatMoney(n, refund.currency);
  const { transaction, booking } = refund;
  const title = {
    REFUNDED: `You refunded ${first} ${money(refund.amount)}`,
    DECLINED: `You declined ${first}’s refund`,
  }[refund.status as "REFUNDED" | "DECLINED"] ?? `${refund.guestName} wants ${money(refund.amount)} back`;

  return (
    <Page back={back} title={title} intro={`${LIVE && booking.what ? `${booking.what}. ` : ""}Booking ${booking.reference}, ${formatLongDate(booking.date)}.`} actions={<RefundStatus of={refund.status} />}>
      <Split
        aside={
          <Group title="The booking" action={<Btn small kind="soft" to={`/bookings/details?id=${booking.id}`}>Open booking</Btn>}>
            <Lines
              rows={[
                { label: "Guest", value: refund.guestName },
                { label: "Payment", value: transaction.reference },
                { label: "Guest paid", value: money(transaction.gross) },
                ...(transaction.refunded > 0 ? [{ label: "Refunded so far", value: money(transaction.refunded) }] : []),
              ]}
              total={{ label: "Left to refund", value: money(transaction.gross - transaction.refunded) }}
            />
          </Group>
        }
      >
        <Group title={refund.reason} note={refund.customerNote ? `What ${first} told us` : undefined}>
          {refund.customerNote && <blockquote className="max-w-[58ch] text-xl leading-snug font-medium text-pretty">{refund.customerNote}</blockquote>}
        </Group>
        {refund.status === "REFUNDED" ? (
          <Notice tone="good" title={`${money(refund.amount)} is on its way back to ${first}`}>{refund.refund.note}</Notice>
        ) : refund.status === "DECLINED" ? (
          <Notice title={refund.decidedAt ? `Declined on ${formatLongDate(refund.decidedAt)}` : "Declined"}>{refund.refund.declineReason ?? "No reason was given."}</Notice>
        ) : canDecide ? (
          <Decision refund={refund} />
        ) : (
          <ViewOnlyNote area="PAYMENTS" min="FULL" />
        )}
      </Split>
    </Page>
  );
}

// "12,000", "12000" or "12000.50" → 12000.5; anything else → NaN.
const parseAmount = (text: string) =>
  /^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(text.trim()) ? Number(text.trim().replaceAll(",", "")) : NaN;

function Decision({ refund }: { refund: Refund }) {
  const action = useCaseAction(refund.id);
  const [amountText, setAmountText] = useState(refund.amount.toLocaleString("en-GB"));
  const [reason, setReason] = useState(refund.reason);
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState<"refund" | "decline" | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [declineError, setDeclineError] = useState<string>();

  const first = refund.guestName.split(" ")[0];
  const { currency, transaction } = refund;
  const m = (n: number) => formatMoney(n, currency);
  // What's left to refund: earlier refunds on this payment come off first.
  const refundable = transaction.gross - transaction.refunded;
  const amount = parseAmount(amountText);
  const valid = amount > 0 && amount <= refundable;
  const reasons = refund.refund.reasonOptions.includes(refund.reason)
    ? refund.refund.reasonOptions
    : [refund.reason, ...refund.refund.reasonOptions];

  function check(e: React.FormEvent) {
    e.preventDefault();
    if (!(amount > 0)) return setError("Enter an amount, such as 12,000.");
    if (amount > refundable) return setError(`Enter ${m(refundable)} or less. That’s all that’s left of this booking.`);
    setAsking("refund");
  }
  function ask(what: "refund" | "decline" | null) {
    action.reset();
    setAsking(what);
  }
  function decline() {
    const text = declineReason.trim();
    if (text.length < 3) return setDeclineError(`Tell ${first} why.`);
    if (tooSoon()) return;
    action.mutate({ action: "decline-refund", body: { reason: text } }, { onSuccess: () => toast("Refund declined") });
  }

  return (
    <Group title="Your decision" note={refund.refund.note}>
      <form onSubmit={check} noValidate className="k-form">
        <div className="k-two">
          <Field id="refund-amount" label={`Amount to give back (${currencySign(currency)})`} error={error} hint={valid && amount < refundable ? `Leaves you ${m(refundable - amount)} of the booking.` : `Up to ${m(refundable)}`}>
            <AmountInput
              {...control("refund-amount", error)}
              decimals
              value={amountText}
              onValueChange={(text) => {
                setAmountText(text);
                setError(undefined);
              }}
            />
          </Field>
          <Field id="refund-reason" label="Reason">
            <Select id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {reasons.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
        </div>
        <div className="k-acts mt-2">
          <Btn type="submit">{valid ? `Refund ${m(amount)}` : "Refund"}</Btn>
          <Btn kind="soft" onClick={() => ask("decline")}>Decline</Btn>
        </div>
      </form>

      <Confirm
        open={asking === "refund"}
        onClose={() => ask(null)}
        title={`Refund ${first} ${valid ? m(amount) : ""}?`}
        action={`Refund ${valid ? m(amount) : ""}`}
        busy={action.isPending}
        onConfirm={() => !tooSoon() && action.mutate({ action: "refund", body: { amount, reason } }, { onSuccess: () => toast("Refund started") })}
      >
        <p>The money goes back to {first} and comes out of what you earn from this booking. You can’t undo this.</p>
        <div className="mt-3 empty:hidden"><Failed error={action.error} fallback="We couldn’t send this refund. Try again." /></div>
      </Confirm>

      <Sheet
        open={asking === "decline"}
        onClose={() => ask(null)}
        title={`Decline ${first}’s refund?`}
        actions={
          <>
            <Btn kind="danger" busy={action.isPending} onClick={decline}>Decline refund</Btn>
            <Btn kind="soft" onClick={() => ask(null)}>Keep it open</Btn>
          </>
        }
      >
        <div className="k-form">
          <p className="leading-relaxed text-(--soft)">{first} keeps the booking as it is and gets nothing back. We send them your reason.</p>
          <Field id="decline-reason" label="Your reason" error={declineError}>
            <textarea
              {...control("decline-reason", declineError)}
              rows={4}
              maxLength={500}
              className={inputClass}
              value={declineReason}
              onChange={(e) => {
                setDeclineReason(e.target.value);
                setDeclineError(undefined);
              }}
            />
          </Field>
          <Failed error={action.error} fallback="We couldn’t decline this refund. Try again." />
        </div>
      </Sheet>
    </Group>
  );
}

"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, Upload, X } from "lucide-react";
import { total } from "@/components/bookings/booking-details";
import { Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { formatDate, formatFileSize, formatMoney } from "@/lib/format";
import { caseStatusLabel, currencyLabel } from "@/lib/labels";
import { caseAmount, isOpen, refundedAmount, settlement, transactionId } from "@/lib/payments";
import {
  refundReasons,
  useVendorStore,
  type Booking,
  type CaseFile,
  type CaseStatus,
  type DisputeCase,
  type PaymentCase,
  type RefundCase,
} from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const primaryClass = "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90";
const dangerClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const statusTextClass: Record<CaseStatus, string> = {
  requested: "text-warning",
  response_due: "text-warning",
  under_review: "text-brand",
  refunded: "text-success",
  declined: "text-muted",
  accepted: "text-muted",
};

export function RefundsDisputes() {
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const bookings = useVendorStore((s) => s.bookings);
  const cases = useVendorStore((s) => s.paymentCases);
  // A case decided on this visit keeps its panel, showing the outcome, until the vendor leaves the page.
  const [decidedIds, setDecidedIds] = useState<string[]>([]);

  const bookingFor = (c: PaymentCase) => bookings.find((b) => b.id === c.bookingId && b.branchId === branchId);
  const branchCases = cases.filter((c) => bookingFor(c));
  const rows = [...branchCases.filter(isOpen), ...branchCases.filter((c) => !isOpen(c))];
  const panels = rows.filter((c) => isOpen(c) || decidedIds.includes(c.id));
  const decided = (id: string) => setDecidedIds((ids) => [...ids, id]);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Refunds &amp; Disputes</h1>
        <Link href="/payments" className={buttonClass}>
          View transactions
        </Link>
      </div>

      <section className={`mt-6 ${card}`}>
        {/* The design says "Open cases" but lists a refunded one too, so closed cases follow the open ones. */}
        <h2 className="text-lg font-semibold">Cases</h2>
        {rows.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No refund requests or disputes.</p>
        ) : (
          <CasesTable rows={rows} bookingFor={(c) => bookingFor(c)!} withPanel={(c) => panels.includes(c)} />
        )}
      </section>

      {panels.length > 0 && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          {panels.map((c) =>
            c.kind === "refund" ? (
              <RefundPanel key={c.id} refund={c} booking={bookingFor(c)!} onDecided={() => decided(c.id)} />
            ) : (
              <DisputePanel key={c.id} dispute={c} booking={bookingFor(c)!} onDecided={() => decided(c.id)} />
            ),
          )}
        </div>
      )}
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

function CasesTable({
  rows,
  bookingFor,
  withPanel,
}: {
  rows: PaymentCase[];
  bookingFor: (c: PaymentCase) => Booking;
  withPanel: (c: PaymentCase) => boolean;
}) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            <th className={headCell}>Case / booking</th>
            <th className={headCell}>Customer</th>
            <th className={headCell}>Amount</th>
            <th className={headCell}>Reason</th>
            <th className={headCell}>Status</th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {rows.map((c) => {
            const booking = bookingFor(c);
            const label = `${c.id} · ${c.bookingId}`;
            return (
              <tr
                key={c.id}
                className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
              >
                <td className={`col-span-2 font-medium whitespace-nowrap md:font-normal ${cell}`}>
                  {/* An open case jumps to its panel, which can be far down on a phone. */}
                  {withPanel(c) ? (
                    <a href={`#case-${c.id}`} className="text-brand hover:underline">
                      {label}
                    </a>
                  ) : (
                    label
                  )}
                </td>
                <td className={`col-span-2 ${cell}`}>{booking.name}</td>
                <td className={`whitespace-nowrap ${cell}`}>{formatMoney(caseAmount(c, total(booking)))}</td>
                <td className={`text-right md:text-left ${cell}`}>{c.reason}</td>
                <td className={`col-span-2 text-sm ${statusTextClass[c.status]} ${cell}`}>{caseStatusLabel[c.status]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CaseFacts({ booking, children }: { booking: Booking; children?: React.ReactNode }) {
  return (
    <div className="mt-5 flex flex-col gap-4 text-[15px]">
      <p>
        Booking: {booking.id} · {formatDate(booking.startsAt)}
      </p>
      <p>
        Transaction: {transactionId(booking)} · {formatMoney(total(booking))}
      </p>
      {children}
    </div>
  );
}

// "12,000" or "12000" → 12000; anything else → NaN.
const parseNaira = (text: string) => (/^\d{1,3}(,\d{3})*$|^\d+$/.test(text.trim()) ? Number(text.replaceAll(",", "")) : NaN);

function RefundPanel({ refund, booking, onDecided }: { refund: RefundCase; booking: Booking; onDecided: () => void }) {
  const cases = useVendorStore((s) => s.paymentCases);
  const issueRefund = useVendorStore((s) => s.issueRefund);
  const declineRefund = useVendorStore((s) => s.declineRefund);
  const [amountText, setAmountText] = useState(refund.amount.toLocaleString("en-US"));
  const [reason, setReason] = useState(refund.reason);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDecline, setConfirmingDecline] = useState(false);

  const gross = total(booking);
  // What's left to refund: earlier refunds on this booking come off first.
  const refundable = gross - refundedAmount(booking.id, gross, cases);
  const amount = parseNaira(amountText);
  const valid = amount > 0 && amount <= refundable;
  const id = `refund-${refund.id}`;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!(amount > 0)) return setError("Enter an amount in whole naira, such as 12,000.");
    if (amount > refundable) return setError(`Enter no more than ${formatMoney(refundable)}, the booking value left to refund.`);
    issueRefund(refund.id, amount, reason);
    onDecided();
  }

  return (
    <section id={`case-${refund.id}`} className={`scroll-mt-6 ${card}`}>
      <h2 className="text-lg font-semibold">Refund · {refund.id}</h2>
      <CaseFacts booking={booking}>
        <p>“{refund.guestMessage}”</p>
      </CaseFacts>

      {refund.status !== "requested" ? (
        <p role="status" className="mt-5 text-[15px] font-medium">
          {refund.status === "refunded"
            ? `${formatMoney(refund.amount)} refunded to ${booking.name}. The revised fee and net payout are in Transactions.`
            : "Refund declined."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={`${id}-amount`} label="Refund amount" error={error ?? undefined}>
              <input
                {...control(`${id}-amount`, error ?? undefined)}
                inputMode="numeric"
                className={inputClass}
                value={amountText}
                onChange={(e) => {
                  setAmountText(e.target.value);
                  setError(null);
                }}
              />
            </Field>
            <Field id={`${id}-currency`} label="Currency">
              {/* Every booking is paid in naira. */}
              <Select id={`${id}-currency`} defaultValue="NGN">
                <option value="NGN">NGN — {currencyLabel.NGN}</option>
              </Select>
            </Field>
          </div>
          <Field id={`${id}-reason`} label="Reason">
            <Select id={`${id}-reason`} value={reason} onChange={(e) => setReason(e.target.value)}>
              {(refundReasons.includes(refund.reason) ? refundReasons : [refund.reason, ...refundReasons]).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <p aria-live="polite" className="text-[15px]">
            Remaining booking value: {formatMoney(valid ? refundable - amount : refundable)}
          </p>
          <p className="text-[13px] text-muted">
            A revised fee and net payout will appear in Transactions after the refund is issued.
          </p>

          {confirmingDecline ? (
            <div role="alertdialog" aria-labelledby={`${id}-decline-title`} className="rounded-md border border-line p-4">
              <p id={`${id}-decline-title`} className="text-[15px] font-medium">
                Decline this refund?
              </p>
              <p className="mt-1 text-sm text-muted">{booking.name} isn&apos;t refunded, and the case closes.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingDecline(false)} className={buttonClass}>
                  Keep request
                </button>
                <button
                  type="button"
                  onClick={() => {
                    declineRefund(refund.id);
                    onDecided();
                  }}
                  className={dangerClass}
                >
                  Decline refund
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setConfirmingDecline(true)} className={buttonClass}>
                Decline refund
              </button>
              <button type="submit" className={primaryClass}>
                {valid ? `Issue ${formatMoney(amount)} refund` : "Issue refund"}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;

function DisputePanel({ dispute, booking, onDecided }: { dispute: DisputeCase; booking: Booking; onDecided: () => void }) {
  const cases = useVendorStore((s) => s.paymentCases);
  const respondToDispute = useVendorStore((s) => s.respondToDispute);
  const acceptDispute = useVendorStore((s) => s.acceptDispute);
  const fileInput = useRef<HTMLInputElement>(null);
  const [response, setResponse] = useState("");
  const [evidence, setEvidence] = useState<CaseFile[]>([]);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmingAccept, setConfirmingAccept] = useState(false);

  const gross = total(booking);
  const { net: held } = settlement(gross, booking.payment, refundedAmount(booking.id, gross, cases));
  const id = `dispute-${dispute.id}`;

  function pickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ""; // so picking the same file again still fires a change
    const rejected = picked.filter((f) => !acceptedTypes.includes(f.type) || f.size > maxSize);
    setFileError(rejected.length ? `${rejected.map((f) => f.name).join(", ")}: choose PDF, PNG or JPEG files of 10 MB or less.` : null);
    const added = picked
      .filter((f) => !rejected.includes(f))
      .map((f) => ({ fileName: f.name, fileSize: f.size, fileUrl: URL.createObjectURL(f) }));
    setEvidence((files) => [...files, ...added]);
  }

  function remove(file: CaseFile) {
    if (file.fileUrl) URL.revokeObjectURL(file.fileUrl);
    setEvidence((files) => files.filter((f) => f !== file));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!response.trim()) return setResponseError("Explain why the charge is valid.");
    respondToDispute(dispute.id, response.trim(), evidence);
    onDecided();
  }

  return (
    <section id={`case-${dispute.id}`} className={`scroll-mt-6 ${card}`}>
      <h2 className="text-lg font-semibold">Dispute · {dispute.id}</h2>
      <CaseFacts booking={booking}>
        {dispute.status === "under_review" && dispute.respondedAt ? (
          <p>Responded: {formatDate(dispute.respondedAt)}</p>
        ) : (
          <p>Respond by: {formatDate(dispute.respondBy)}</p>
        )}
      </CaseFacts>

      {dispute.status !== "accepted" && held !== null && (
        <p className="mt-5 flex gap-3 rounded-md bg-warning-soft p-4 text-[15px]">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          {formatMoney(held)} net is held while this case is open.
        </p>
      )}

      {dispute.status === "accepted" ? (
        <p role="status" className="mt-5 text-[15px] font-medium">
          Dispute accepted. {formatMoney(gross)} goes back to {booking.name}.
        </p>
      ) : dispute.status === "under_review" ? (
        <div className="mt-5 flex flex-col gap-4 text-[15px]">
          <p role="status" className="font-medium">
            Response submitted. BRDRS will tell you the outcome; the net stays held until then.
          </p>
          <div>
            <p className="text-sm font-medium">Your response</p>
            <p className="mt-2 whitespace-pre-line">{dispute.response}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Evidence</p>
            <p className="mt-2">{dispute.evidence.length ? dispute.evidence.map((f) => f.fileName).join(" · ") : "None attached"}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-5">
          <Field id={`${id}-response`} label="Response to dispute" error={responseError ?? undefined}>
            <textarea
              {...control(`${id}-response`, responseError ?? undefined)}
              rows={4}
              placeholder="Explain what happened and what your evidence shows."
              className={textareaClass}
              value={response}
              onChange={(e) => {
                setResponse(e.target.value);
                setResponseError(null);
              }}
            />
          </Field>

          <div role="group" aria-labelledby={`${id}-evidence-label`}>
            <p id={`${id}-evidence-label`} className="text-sm font-medium">
              Evidence
            </p>
            {evidence.length === 0 ? (
              <p className="mt-2 text-[15px] text-muted">No files attached yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-line rounded-md border border-line">
                {evidence.map((f) => (
                  <li key={f.fileUrl} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-[15px]">
                    <span className="min-w-0 truncate">{f.fileName}</span>
                    <span className="shrink-0 text-muted">· {formatFileSize(f.fileSize)}</span>
                    <button
                      type="button"
                      onClick={() => remove(f)}
                      className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"
                    >
                      <X className="size-4" aria-hidden />
                      <span className="sr-only">Remove {f.fileName}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
            <input ref={fileInput} type="file" multiple accept={acceptedTypes.join(",")} hidden onChange={pickFiles} />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              aria-describedby={fileError ? `${id}-file-error` : undefined}
              className={`mt-3 flex items-center gap-2 ${buttonClass}`}
            >
              <Upload className="size-4" aria-hidden />
              Upload evidence
            </button>
            {fileError && (
              <p id={`${id}-file-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                {fileError}
              </p>
            )}
          </div>

          {confirmingAccept ? (
            <div role="alertdialog" aria-labelledby={`${id}-accept-title`} className="rounded-md border border-line p-4">
              <p id={`${id}-accept-title`} className="text-[15px] font-medium">
                Accept this dispute?
              </p>
              <p className="mt-1 text-sm text-muted">
                {formatMoney(gross)} goes back to {booking.name}, and the held net isn&apos;t paid out.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingAccept(false)} className={buttonClass}>
                  Keep case open
                </button>
                <button
                  type="button"
                  onClick={() => {
                    acceptDispute(dispute.id);
                    onDecided();
                  }}
                  className={dangerClass}
                >
                  Accept dispute
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setConfirmingAccept(true)} className={buttonClass}>
                Accept dispute
              </button>
              <button type="submit" className={primaryClass}>
                Submit response
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}

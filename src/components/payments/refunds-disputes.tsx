"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, Upload, X } from "lucide-react";
import { AmountInput, Field, Select, control, inputClass } from "@/components/listing/form-controls";
import { FileLink } from "@/components/file-link";
import { ViewOnlyNote } from "@/components/shell/access";
import { errorMessage } from "@/lib/api/client";
import { useCan, useCurrentBranch } from "@/lib/api/me";
import {
  useCase,
  useCaseAction,
  useCases,
  type CaseDetail,
  type CaseRow,
  type CaseStatus,
} from "@/lib/api/payments";
import { formatDate, formatFileSize, formatMoney } from "@/lib/format";
import { uploadPrivateFile, UploadError } from "@/lib/upload";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const pagerButton =
  "rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;
const pageSize = 20;

const statusTextClass: Record<CaseStatus, string> = {
  REQUESTED: "text-warning",
  RESPONSE_DUE: "text-warning",
  UNDER_REVIEW: "text-brand",
  REFUNDED: "text-success",
  DECLINED: "text-muted",
  ACCEPTED: "text-muted",
  WON: "text-success",
  LOST: "text-muted",
};

export function RefundsDisputes() {
  const branchId = useCurrentBranch()?.id;
  const [page, setPage] = useState(1);
  const list = useCases({ filter: "all", branchId, page, limit: pageSize });
  // Every open case gets a panel, wherever it falls in the list.
  const open = useCases({ filter: "open", branchId, page: 1, limit: 100 });
  // A case decided on this visit keeps its panel, showing the outcome, until the vendor leaves the page.
  const [decidedIds, setDecidedIds] = useState<string[]>([]);

  const openCases = open.data?.cases ?? [];
  const panelIds = [...openCases.map((c) => c.id), ...decidedIds.filter((id) => !openCases.some((c) => c.id === id))];
  const kindOf = (id: string) =>
    openCases.find((c) => c.id === id)?.kind ?? list.data?.cases.find((c) => c.id === id)?.kind;
  const decided = (id: string) => setDecidedIds((ids) => (ids.includes(id) ? ids : [...ids, id]));

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Refunds &amp; Disputes</h1>
        <Link href="/payments" className={buttonClass}>
          View transactions
        </Link>
      </div>

      <ViewOnlyNote area="PAYMENTS" min="FULL" className="mt-4" />

      <section className={`mt-6 ${card}`}>
        {/* The design says "Open cases" but lists a refunded one too, so this lists every case, newest first. */}
        <h2 className="text-lg font-semibold">Cases</h2>
        {list.isError ? (
          <div role="alert" className="mt-5">
            <p className="text-[15px]">{errorMessage(list.error, "We couldn't load refunds and disputes.")}</p>
            <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
              Try again
            </button>
          </div>
        ) : !list.data ? (
          <p role="status" className="mt-5 text-[15px] text-muted">
            Loading cases…
          </p>
        ) : list.data.cases.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No refund requests or disputes.</p>
        ) : (
          <CasesTable rows={list.data.cases} withPanel={(c) => panelIds.includes(c.id)} />
        )}
        {list.data && list.data.pagination.totalPages > 1 && (
          <nav aria-label="Case pages" className="mt-5 flex items-center justify-end gap-3">
            <p className="text-[15px] text-muted">
              Page {list.data.pagination.page} of {list.data.pagination.totalPages}
            </p>
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={pagerButton}>
              Previous
            </button>
            <button
              type="button"
              disabled={page >= list.data.pagination.totalPages}
              onClick={() => setPage(page + 1)}
              className={pagerButton}
            >
              Next
            </button>
          </nav>
        )}
      </section>

      {panelIds.length > 0 && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          {panelIds.map((id) =>
            kindOf(id) === "REFUND" ? (
              <RefundPanel key={id} id={id} onDecided={() => decided(id)} />
            ) : (
              <DisputePanel key={id} id={id} onDecided={() => decided(id)} />
            ),
          )}
        </div>
      )}
    </>
  );
}

const cell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";

function CasesTable({ rows, withPanel }: { rows: CaseRow[]; withPanel: (c: CaseRow) => boolean }) {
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
            const label = `${c.reference} · ${c.bookingReference}`;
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
                <td className={`col-span-2 ${cell}`}>{c.guestName}</td>
                <td className={`whitespace-nowrap ${cell}`}>{formatMoney(c.amount, c.currency)}</td>
                <td className={`text-right md:text-left ${cell}`}>{c.reason}</td>
                <td className={`col-span-2 text-sm ${statusTextClass[c.status]} ${cell}`}>{c.statusLabel}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Loads a case for its panel.
function CasePanel({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: (c: CaseDetail) => React.ReactNode;
}) {
  const detail = useCase(id);
  return (
    <section id={`case-${id}`} className={`scroll-mt-6 ${card}`}>
      {detail.isError ? (
        <div role="alert">
          <p className="text-[15px]">{errorMessage(detail.error, "We couldn't load this case.")}</p>
          <button type="button" onClick={() => detail.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !detail.data ? (
        <p role="status" className="text-[15px] text-muted">
          Loading {title.toLowerCase()}…
        </p>
      ) : (
        <>
          <h2 className="text-lg font-semibold">
            {title} · {detail.data.reference}
          </h2>
          <div className="mt-5 flex flex-col gap-4 text-[15px]">
            <p>
              Booking: {detail.data.booking.reference} · {formatDate(detail.data.booking.date)}
            </p>
            <p>
              Transaction: {detail.data.transaction.reference} ·{" "}
              {formatMoney(detail.data.transaction.gross, detail.data.currency)}
            </p>
          </div>
          {children(detail.data)}
        </>
      )}
    </section>
  );
}

// "12,000", "12000" or "12000.50" → 12000.5; anything else → NaN.
const parseAmount = (text: string) =>
  /^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(text.trim()) ? Number(text.trim().replaceAll(",", "")) : NaN;

function RefundPanel({ id, onDecided }: { id: string; onDecided: () => void }) {
  return (
    <CasePanel id={id} title="Refund">
      {(c) => c.kind === "REFUND" && <RefundDecision refund={c} onDecided={onDecided} />}
    </CasePanel>
  );
}

function RefundDecision({
  refund,
  onDecided,
}: {
  refund: Extract<CaseDetail, { kind: "REFUND" }>;
  onDecided: () => void;
}) {
  const action = useCaseAction(refund.id);
  const canDecide = useCan()("PAYMENTS", "FULL");
  const [amountText, setAmountText] = useState(refund.amount.toLocaleString("en-US"));
  const [reason, setReason] = useState(refund.reason);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declineError, setDeclineError] = useState<string | null>(null);

  const { currency, transaction } = refund;
  const m = (n: number) => formatMoney(n, currency);
  // What's left to refund: earlier refunds on this payment come off first.
  const refundable = transaction.gross - transaction.refunded;
  const amount = parseAmount(amountText);
  const valid = amount > 0 && amount <= refundable;
  const formId = `refund-${refund.id}`;
  const reasons = refund.refund.reasonOptions.includes(refund.reason)
    ? refund.refund.reasonOptions
    : [refund.reason, ...refund.refund.reasonOptions];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!(amount > 0)) return setError("Enter an amount, such as 12,000.");
    if (amount > refundable) return setError(`Enter no more than ${m(refundable)}, the booking value left to refund.`);
    action.mutate({ action: "refund", body: { amount, reason } }, { onSuccess: onDecided });
  }

  function decline() {
    const text = declineReason.trim();
    if (text.length < 3) return setDeclineError("Tell the guest why you're declining.");
    action.mutate({ action: "decline-refund", body: { reason: text } }, { onSuccess: onDecided });
  }

  const failed = action.error && (
    <p role="alert" className="text-sm text-red-600">
      {errorMessage(action.error, "We couldn't update this refund. Try again.")}
    </p>
  );

  return (
    <>
      {refund.customerNote && <p className="mt-4 text-[15px]">“{refund.customerNote}”</p>}

      {refund.status !== "REQUESTED" ? (
        <p role="status" className="mt-5 text-[15px] font-medium">
          {refund.status === "REFUNDED"
            ? `${m(refund.amount)} refunded to ${refund.guestName}. ${refund.refund.note}`
            : `Refund declined${refund.refund.declineReason ? `: ${refund.refund.declineReason}` : "."}`}
        </p>
      ) : !canDecide ? (
        <p className="mt-5 text-[15px] text-muted">Waiting for the business owner to issue or decline this refund.</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={`${formId}-amount`} label="Refund amount" error={error ?? undefined}>
              <AmountInput
                {...control(`${formId}-amount`, error ?? undefined)}
                decimals
                value={amountText}
                onValueChange={(text) => {
                  setAmountText(text);
                  setError(null);
                }}
              />
            </Field>
            <Field id={`${formId}-currency`} label="Currency">
              {/* A refund is in the payment's currency. */}
              <Select id={`${formId}-currency`} defaultValue={currency}>
                <option value={currency}>{currency}</option>
              </Select>
            </Field>
          </div>
          <Field id={`${formId}-reason`} label="Reason">
            <Select id={`${formId}-reason`} value={reason} onChange={(e) => setReason(e.target.value)}>
              {reasons.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <p aria-live="polite" className="text-[15px]">
            Remaining booking value: {m(valid ? refundable - amount : refundable)}
          </p>
          <p className="text-[13px] text-muted">{refund.refund.note}</p>
          {failed}

          {confirmingDecline ? (
            <div role="alertdialog" aria-labelledby={`${formId}-decline-title`} className="rounded-md border border-line p-4">
              <p id={`${formId}-decline-title`} className="text-[15px] font-medium">
                Decline this refund?
              </p>
              <p className="mt-1 text-sm text-muted">{refund.guestName} isn&apos;t refunded, and the case closes.</p>
              <div className="mt-4">
                <Field id={`${formId}-decline-reason`} label="Reason for declining" error={declineError ?? undefined}>
                  <textarea
                    {...control(`${formId}-decline-reason`, declineError ?? undefined)}
                    rows={3}
                    maxLength={500}
                    className={textareaClass}
                    value={declineReason}
                    onChange={(e) => {
                      setDeclineReason(e.target.value);
                      setDeclineError(null);
                    }}
                  />
                </Field>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingDecline(false)} className={buttonClass}>
                  Keep request
                </button>
                <button type="button" disabled={action.isPending} onClick={decline} className={dangerClass}>
                  {action.isPending ? "Declining…" : "Decline refund"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setConfirmingDecline(true)} className={buttonClass}>
                Decline refund
              </button>
              <button type="submit" disabled={action.isPending} className={primaryClass}>
                {action.isPending ? "Issuing…" : valid ? `Issue ${m(amount)} refund` : "Issue refund"}
              </button>
            </div>
          )}
        </form>
      )}
    </>
  );
}

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;
const maxFiles = 10; // the backend's limit for one response
const maxEvidence = 20; // the backend's limit for a dispute

function DisputePanel({ id, onDecided }: { id: string; onDecided: () => void }) {
  return (
    <CasePanel id={id} title="Dispute">
      {(c) => c.kind === "DISPUTE" && <DisputeDecision dispute={c} onDecided={onDecided} />}
    </CasePanel>
  );
}

function DisputeDecision({
  dispute,
  onDecided,
}: {
  dispute: Extract<CaseDetail, { kind: "DISPUTE" }>;
  onDecided: () => void;
}) {
  const action = useCaseAction(dispute.id);
  const canDecide = useCan()("PAYMENTS", "FULL");
  const fileInput = useRef<HTMLInputElement>(null);
  const [response, setResponse] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmingAccept, setConfirmingAccept] = useState(false);

  const { currency, dispute: d } = dispute;
  const m = (n: number) => formatMoney(n, currency);
  const formId = `dispute-${dispute.id}`;
  const busy = uploading || action.isPending;

  function pickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ""; // so picking the same file again still fires a change
    const rejected = picked.filter((f) => !acceptedTypes.includes(f.type) || f.size > maxSize);
    const added = picked.filter((f) => !rejected.includes(f));
    const tooMany = files.length + added.length > maxFiles;
    setFileError(
      rejected.length
        ? `${rejected.map((f) => f.name).join(", ")}: choose PDF, PNG or JPEG files of 10 MB or less.`
        : tooMany
          ? `Attach up to ${maxFiles} files.`
          : null,
    );
    setFiles((current) => [...current, ...added].slice(0, maxFiles));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = response.trim();
    if (text.length < 10) return setResponseError("Explain why the charge is valid, in at least 10 characters.");
    setUploading(true);
    let evidence;
    try {
      evidence = await Promise.all(
        files.map(async (f) => ({ name: f.name, objectKey: await uploadPrivateFile(f, { folder: "vendorDisputes" }) })),
      );
    } catch (err) {
      setFileError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
      return;
    } finally {
      setUploading(false);
    }
    action.mutate({ action: "response", body: { response: text, evidence } }, { onSuccess: onDecided });
  }

  const open = dispute.status === "RESPONSE_DUE" || dispute.status === "UNDER_REVIEW";

  return (
    <>
      {d.respondBy && <p className="mt-4 text-[15px]">Respond by: {formatDate(d.respondBy)}</p>}

      {open && d.heldAmount > 0 && (
        <p className="mt-5 flex gap-3 rounded-md bg-warning-soft p-4 text-[15px]">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          {d.banner}
        </p>
      )}

      {dispute.status === "ACCEPTED" || dispute.status === "LOST" || dispute.status === "WON" ? (
        <p role="status" className="mt-5 text-[15px] font-medium">
          {dispute.status === "WON"
            ? "Dispute won. The held amount has been released."
            : `${dispute.statusLabel}. ${m(dispute.amount)} goes back to ${dispute.guestName}.`}
        </p>
      ) : dispute.status === "UNDER_REVIEW" ? (
        <div className="mt-5 flex flex-col gap-4 text-[15px]">
          <p role="status" className="font-medium">
            Response submitted. BRDRS will tell you the outcome; the net stays held until then.
          </p>
          <div>
            <p className="text-sm font-medium">Your response</p>
            <p className="mt-2 whitespace-pre-line">{d.response}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Evidence</p>
            {d.evidence.length === 0 ? (
              <p className="mt-2">None attached</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1">
                {d.evidence.map((f, i) => (
                  <li key={i}>
                    <FileLink file={f} />
                  </li>
                ))}
              </ul>
            )}
            {canDecide && <AddEvidence dispute={dispute} />}
          </div>
        </div>
      ) : !canDecide ? (
        <p className="mt-5 text-[15px] text-muted">Waiting for the business owner to respond to or accept this dispute.</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-5">
          {d.canRespond ? (
            <>
              <Field id={`${formId}-response`} label="Response to dispute" error={responseError ?? undefined}>
                <textarea
                  {...control(`${formId}-response`, responseError ?? undefined)}
                  rows={4}
                  maxLength={3000}
                  placeholder="Explain what happened and what your evidence shows."
                  className={textareaClass}
                  value={response}
                  onChange={(e) => {
                    setResponse(e.target.value);
                    setResponseError(null);
                  }}
                />
              </Field>

              <div role="group" aria-labelledby={`${formId}-evidence-label`}>
                <p id={`${formId}-evidence-label`} className="text-sm font-medium">
                  Evidence
                </p>
                {files.length === 0 ? (
                  <p className="mt-2 text-[15px] text-muted">No files attached yet.</p>
                ) : (
                  <ul className="mt-2 flex flex-col divide-y divide-line rounded-md border border-line">
                    {files.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-[15px]">
                        <span className="min-w-0 truncate">{f.name}</span>
                        <span className="shrink-0 text-muted">· {formatFileSize(f.size)}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setFiles((current) => current.filter((x) => x !== f))}
                          className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"
                        >
                          <X className="size-4" aria-hidden />
                          <span className="sr-only">Remove {f.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
                <input ref={fileInput} type="file" multiple accept={acceptedTypes.join(",")} hidden onChange={pickFiles} />
                <button
                  type="button"
                  disabled={busy || files.length >= maxFiles}
                  onClick={() => fileInput.current?.click()}
                  aria-describedby={fileError ? `${formId}-file-error` : undefined}
                  className={`mt-3 flex items-center gap-2 ${buttonClass}`}
                >
                  <Upload className="size-4" aria-hidden />
                  Upload evidence
                </button>
                {fileError && (
                  <p id={`${formId}-file-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                    {fileError}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-[15px]">The response deadline has passed.</p>
          )}

          {action.error && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage(action.error, "We couldn't update this dispute. Try again.")}
            </p>
          )}

          {confirmingAccept ? (
            <div role="alertdialog" aria-labelledby={`${formId}-accept-title`} className="rounded-md border border-line p-4">
              <p id={`${formId}-accept-title`} className="text-[15px] font-medium">
                Accept this dispute?
              </p>
              <p className="mt-1 text-sm text-muted">
                {m(dispute.amount)} goes back to {dispute.guestName}, and the held net isn&apos;t paid out.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingAccept(false)} className={buttonClass}>
                  Keep case open
                </button>
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ action: "accept-dispute" }, { onSuccess: onDecided })}
                  className={dangerClass}
                >
                  {action.isPending ? "Accepting…" : "Accept dispute"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" disabled={busy} onClick={() => setConfirmingAccept(true)} className={buttonClass}>
                Accept dispute
              </button>
              {d.canRespond && (
                <button type="submit" disabled={busy} className={primaryClass}>
                  {uploading ? "Uploading…" : action.isPending ? "Submitting…" : "Submit response"}
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </>
  );
}

// Evidence added after the response, while BRDRS reviews the dispute. Files upload as soon as they're picked.
function AddEvidence({ dispute }: { dispute: Extract<CaseDetail, { kind: "DISPUTE" }> }) {
  const action = useCaseAction(dispute.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const room = maxEvidence - dispute.dispute.evidence.length;
  const errorId = `dispute-${dispute.id}-add-error`;

  async function pickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ""; // so picking the same file again still fires a change
    const rejected = picked.filter((f) => !acceptedTypes.includes(f.type) || f.size > maxSize);
    if (rejected.length) {
      return setError(`${rejected.map((f) => f.name).join(", ")}: choose PDF, PNG or JPEG files of 10 MB or less.`);
    }
    if (picked.length > Math.min(room, maxFiles)) {
      return setError(`Add up to ${Math.min(room, maxFiles)} more ${room === 1 ? "file" : "files"}.`);
    }
    setError(null);
    setUploading(true);
    let evidence;
    try {
      evidence = await Promise.all(
        picked.map(async (f) => ({ name: f.name, objectKey: await uploadPrivateFile(f, { folder: "vendorDisputes" }) })),
      );
    } catch (err) {
      setError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
      return;
    } finally {
      setUploading(false);
    }
    action.mutate({ action: "evidence", body: { evidence } });
  }

  if (room <= 0) return null;

  return (
    <>
      {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
      <input ref={fileInput} type="file" multiple accept={acceptedTypes.join(",")} hidden onChange={pickFiles} />
      <button
        type="button"
        disabled={uploading || action.isPending}
        onClick={() => fileInput.current?.click()}
        aria-describedby={error || action.error ? errorId : undefined}
        className={`mt-3 flex items-center gap-2 ${buttonClass}`}
      >
        <Upload className="size-4" aria-hidden />
        {uploading ? "Uploading…" : action.isPending ? "Adding…" : "Add evidence"}
      </button>
      {(error || action.error) && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-600">
          {error ?? errorMessage(action.error, "We couldn't add the evidence. Try again.")}
        </p>
      )}
    </>
  );
}

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Download, Paperclip, X } from "lucide-react";
import { at } from "@/components/bookings/status";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import {
  useCreateSupportRequest,
  useReplyToSupportRequest,
  useSupportOverview,
  useSupportRequest,
  useSupportRequests,
  type Agreement,
  type SupportOverview,
  type SupportStatus,
  type SupportTopic,
} from "@/lib/api/settings";
import { formatDate, formatFileSize } from "@/lib/format";
import { uploadFile, UploadError } from "@/lib/upload";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-white";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";
const pagerButton =
  "rounded-md border border-line px-3 py-1.5 text-sm font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const topics: { topic: SupportTopic; label: string }[] = [
  { topic: "BOOKINGS", label: "Bookings" },
  { topic: "PAYMENTS_PAYOUTS", label: "Payments & payouts" },
  { topic: "LISTING", label: "Listing" },
  { topic: "VERIFICATION", label: "Verification" },
  { topic: "ACCOUNT", label: "Staff & account" },
  { topic: "TECHNICAL", label: "Technical problem" },
  { topic: "OTHER", label: "Something else" },
];
const statusLabel: Record<SupportStatus, string> = { OPEN: "Open", IN_PROGRESS: "In progress", RESOLVED: "Resolved" };
const agreementStatusLabel: Record<Agreement["status"], string> = {
  ACTIVE: "Active",
  EXPIRED: "Expired",
  TERMINATED: "Terminated",
};

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;
const requestsPageSize = 5;

const focusForm = () => document.getElementById("support-topic")?.focus();

export function Support() {
  const overview = useSupportOverview();
  // Bumped after sending, so the form remounts empty.
  const [resets, setResets] = useState(0);
  const [sent, setSent] = useState("");
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "sent" from before would be stale.
  useLayoutEffect(() => () => setSent(""), []);
  const [openId, setOpenId] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);

  function open(id: string) {
    flushSync(() => setOpenId(id));
    conversationRef.current?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Support &amp; Agreement</h1>
        <button type="button" onClick={focusForm} className={buttonClass}>
          Contact vendor success
        </button>
      </div>

      {/* Two columns from xl: below that the request form needs the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ContactCard overview={overview} />
          <SupportRequestForm
            key={resets}
            sent={sent}
            onEdit={() => setSent("")}
            onSent={(id, reference) => {
              setResets((n) => n + 1);
              setSent(reference);
              setOpenId(id);
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {overview.data?.agreementVisible && <AgreementCard agreement={overview.data.agreement} />}
          <RequestsCard openId={openId} onOpen={open} />
        </div>
      </div>

      <div ref={conversationRef} className="scroll-mt-6">
        {openId && <Conversation key={openId} id={openId} onClose={() => setOpenId(null)} />}
      </div>
    </>
  );
}

function ContactCard({ overview }: { overview: ReturnType<typeof useSupportOverview> }) {
  const contact = overview.data?.contact;
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Contact vendor success</h2>
      {overview.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(overview.error, "We couldn't load the support details.")}</p>
          <button type="button" onClick={() => overview.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !contact ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading…
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-4 text-[15px]">
          <p>
            Email:{" "}
            <a href={`mailto:${contact.email}`} className="hover:text-brand hover:underline">
              {contact.email}
            </a>
          </p>
          {contact.phone && (
            <p>
              Phone:{" "}
              <a href={`tel:${contact.phone.replaceAll(" ", "")}`} className="hover:text-brand hover:underline">
                {contact.phone}
              </a>
            </p>
          )}
          <p>Team hours: {contact.hours}</p>
        </div>
      )}
      {/* A support request is the conversation: replies come back in it. */}
      <button type="button" onClick={focusForm} className={`mt-5 ${buttonClass}`}>
        Start a conversation
      </button>
    </section>
  );
}

type Errors = Partial<Record<"topic" | "subject" | "message", string>>;

function SupportRequestForm({
  sent,
  onEdit,
  onSent,
}: {
  sent: string;
  onEdit: () => void;
  onSent: (id: string, reference: string) => void;
}) {
  const create = useCreateSupportRequest();
  const [topic, setTopic] = useState<SupportTopic | "">("");
  const [reference, setReference] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const attachButton = useRef<HTMLButtonElement>(null);
  const busy = uploading || create.isPending;

  function edit<T>(setter: (value: T) => void, field?: keyof Errors) {
    return (value: T) => {
      setter(value);
      if (field) setErrors((e) => ({ ...e, [field]: undefined }));
      onEdit();
    };
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires a change
    if (!picked) return;
    if (!acceptedTypes.includes(picked.type) || picked.size > maxSize) {
      setFileError(`${picked.name}: choose a PDF, PNG or JPEG file of 10 MB or less.`);
      return;
    }
    setFileError("");
    setFile(picked);
    onEdit();
  }

  function removeFile() {
    setFile(null);
    attachButton.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found: Errors = {};
    if (!topic) found.topic = "Choose a topic.";
    if (subject.trim().length < 3) found.subject = "Enter a subject of at least 3 characters.";
    if (message.trim().length < 5) found.message = "Tell us what you need help with.";
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0 || !topic) {
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    let attachments;
    if (file) {
      setUploading(true);
      try {
        attachments = [{ name: file.name, url: await uploadFile(file, { folder: "vendorSupport" }), sizeBytes: file.size }];
      } catch (err) {
        setFileError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
        return;
      } finally {
        setUploading(false);
      }
    }
    create.mutate(
      {
        topic,
        relatedRef: reference.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
        attachments,
      },
      { onSuccess: (request) => onSent(request.id, request.reference) },
    );
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Send a support request</h2>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="support-topic" label="Topic" error={errors.topic}>
            <Select
              {...control("support-topic", errors.topic)}
              value={topic}
              onChange={(e) => edit(setTopic, "topic")(e.target.value as SupportTopic)}
            >
              <option value="" disabled>
                Choose a topic
              </option>
              {topics.map((t) => (
                <option key={t.topic} value={t.topic}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="support-reference" label="Booking or payout reference">
            <input
              id="support-reference"
              className={inputClass}
              maxLength={60}
              placeholder="Optional, like SK-1048 or PO-1002"
              value={reference}
              onChange={(e) => edit(setReference)(e.target.value)}
            />
          </Field>
        </div>
        <Field id="support-subject" label="Subject" error={errors.subject}>
          <input
            {...control("support-subject", errors.subject)}
            className={inputClass}
            maxLength={150}
            value={subject}
            onChange={(e) => edit(setSubject, "subject")(e.target.value)}
          />
        </Field>
        <Field id="support-message" label="Message" error={errors.message}>
          <textarea
            {...control("support-message", errors.message)}
            rows={3}
            maxLength={4000}
            className={textareaClass}
            value={message}
            onChange={(e) => edit(setMessage, "message")(e.target.value)}
          />
        </Field>

        <div role="group" aria-labelledby="support-attachment-label">
          <p id="support-attachment-label" className="text-sm font-medium">
            Attachment
          </p>
          <div className="mt-2 flex min-h-11 items-center gap-2 rounded-md border border-line py-1 pr-1 pl-3 text-[15px]">
            {file ? (
              <>
                <span className="min-w-0 truncate">{file.name}</span>
                <span className="shrink-0 text-muted">· {formatFileSize(file.size)}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={removeFile}
                  className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                  <span className="sr-only">Remove {file.name}</span>
                </button>
              </>
            ) : (
              <span className="text-muted">No file attached. PDF, PNG or JPEG up to 10 MB.</span>
            )}
          </div>
          {fileError && (
            <p id="support-file-error" role="alert" className="mt-1.5 text-sm text-red-600">
              {fileError}
            </p>
          )}
        </div>

        {create.error && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(create.error, "We couldn't send your request. Try again.")}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {/* Hidden; the button opens it, so it's reachable by keyboard. */}
          <input ref={fileInput} type="file" accept={acceptedTypes.join(",")} hidden onChange={pickFile} />
          <button
            ref={attachButton}
            type="button"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            aria-describedby={fileError ? "support-file-error" : undefined}
            className={`flex items-center gap-2 ${buttonClass}`}
          >
            <Paperclip className="size-4" aria-hidden />
            {file ? "Replace file" : "Attach file"}
          </button>
          <button type="submit" disabled={busy} className={primaryClass}>
            {uploading ? "Uploading…" : create.isPending ? "Sending…" : "Send request"}
          </button>
          <p role="status" className="text-sm text-success">
            {sent && `Request ${sent} sent. Replies from vendor success appear in its conversation.`}
          </p>
        </div>
      </form>
    </section>
  );
}

function AgreementCard({ agreement }: { agreement: SupportOverview["agreement"] }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Vendor agreement</h2>
      {!agreement ? (
        <p className="mt-5 text-[15px] text-muted">BRDRS hasn&apos;t added your agreement yet.</p>
      ) : (
        <>
          <p className={`mt-4 text-sm ${agreement.status === "ACTIVE" ? "text-success" : "text-warning"}`}>
            {agreementStatusLabel[agreement.status]}
          </p>
          <div className="mt-4 flex flex-col gap-4 text-[15px]">
            <p>Business: {agreement.businessName}</p>
            <p>Agreement: {agreement.agreement}</p>
            {agreement.signedAt && <p>Signed: {formatDate(agreement.signedAt)}</p>}
            {agreement.renewalDate && <p>Renewal date: {formatDate(agreement.renewalDate)}</p>}
            {agreement.signatory && <p>Signatory: {agreement.signatory}</p>}
          </div>
          {agreement.documentUrl && (
            <a
              href={agreement.documentUrl}
              target="_blank"
              rel="noreferrer"
              className={`mt-5 inline-flex items-center gap-2 ${buttonClass}`}
            >
              <Download className="size-4" aria-hidden />
              Download agreement
            </a>
          )}
          <p className="mt-5 text-[13px] text-muted">{agreement.note}</p>
        </>
      )}
    </section>
  );
}

const cell = "md:px-4 md:py-3.5";
const headCell = "px-4 py-3 font-normal";

function RequestsCard({ openId, onOpen }: { openId: string | null; onOpen: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const list = useSupportRequests(page, requestsPageSize);
  const data = list.data;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Recent support requests</h2>
      {list.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(list.error, "We couldn't load your support requests.")}</p>
          <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading…
        </p>
      ) : data.requests.length === 0 ? (
        <p className="mt-5 text-[15px] text-muted">No support requests yet.</p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className={headCell}>Reference</th>
                <th className={headCell}>Subject</th>
                <th className={headCell}>Status</th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {data.requests.map((r) => (
                <tr
                  key={r.id}
                  className={`relative grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 ${
                    r.id === openId ? "border-brand bg-brand-soft md:border-line" : "border-line hover:bg-subtle"
                  }`}
                >
                  <td className={`whitespace-nowrap ${cell}`}>
                    {/* The button covers the whole row, so any part of it opens the conversation. */}
                    <button
                      type="button"
                      aria-current={r.id === openId ? "true" : undefined}
                      onClick={() => onOpen(r.id)}
                      className="text-left font-medium after:absolute after:inset-0 md:font-normal"
                    >
                      {r.reference}
                      <span className="sr-only">: {r.subject}</span>
                    </button>
                    <br />
                    {formatDate(r.createdAt)}
                  </td>
                  <td className={`col-span-2 row-start-2 md:row-auto ${cell}`}>{r.subject}</td>
                  <td className={`text-sm ${r.status === "RESOLVED" ? "text-success" : "text-brand"} ${cell}`}>
                    {statusLabel[r.status]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!data?.requests.length}
          onClick={() => data?.requests[0] && onOpen(data.requests[0].id)}
          className={buttonClass}
        >
          View conversations
        </button>
        {data && data.pagination.totalPages > 1 && (
          <nav aria-label="Support request pages" className="ml-auto flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={pagerButton}>
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage(page + 1)}
              className={pagerButton}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}

function Conversation({ id, onClose }: { id: string; onClose: () => void }) {
  const timeZone = useMe().vendor.timezone;
  const request = useSupportRequest(id);
  const reply = useReplyToSupportRequest(id);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return setError("Write a reply before sending it.");
    reply.mutate(text, { onSuccess: () => setBody("") });
  }

  const r = request.data;
  return (
    <section aria-labelledby="conversation-title" className={`mt-6 ${card}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="conversation-title" className="text-lg font-semibold">
          {r ? `${r.reference} · ${r.subject}` : "Conversation"}
        </h2>
        <button type="button" onClick={onClose} className={buttonClass}>
          Close
        </button>
      </div>
      {request.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(request.error, "We couldn't load this conversation.")}</p>
          <button type="button" onClick={() => request.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !r ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading conversation…
        </p>
      ) : (
        <>
          <p className={`mt-2 text-sm ${r.status === "RESOLVED" ? "text-success" : "text-brand"}`}>
            {statusLabel[r.status]}
            {r.relatedRef && <span className="text-muted"> · {r.relatedRef}</span>}
          </p>
          <ol className="mt-5 flex flex-col gap-4">
            {r.messages.map((m) => (
              <li key={m.id} className={`rounded-md p-4 ${m.authorType === "SUPPORT" ? "bg-brand-soft" : "bg-subtle"}`}>
                <p className="text-sm font-medium">
                  {m.authorName} · {at(m.createdAt, timeZone)}
                </p>
                <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{m.body}</p>
                {m.attachments.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {m.attachments.map((a) => (
                      <li key={a.url}>
                        <a href={a.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                          {a.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>

          <form noValidate onSubmit={handleSubmit} className="mt-5">
            <Field id="support-reply" label="Reply" error={error || undefined}>
              <textarea
                {...control("support-reply", error || undefined)}
                rows={3}
                maxLength={4000}
                className={textareaClass}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  setError("");
                }}
              />
            </Field>
            {r.status === "RESOLVED" && <p className="mt-1.5 text-sm text-muted">Replying reopens this request.</p>}
            {reply.error && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {errorMessage(reply.error, "We couldn't send your reply. Try again.")}
              </p>
            )}
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={reply.isPending} className={primaryClass}>
                {reply.isPending ? "Sending…" : "Send reply"}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}

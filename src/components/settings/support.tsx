"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Download, Paperclip, X } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { formatDate, formatFileSize } from "@/lib/format";
import { supportStatusLabel } from "@/lib/labels";
import { supportTopics, useVendorStore, vendorSuccess, type CaseFile } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const disabledClass = "disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-white";
const primaryClass = "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;

export function Support() {
  // Bumped after sending, so the form remounts empty.
  const [resets, setResets] = useState(0);
  const [sentId, setSentId] = useState("");
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "sent" from before would be stale.
  useLayoutEffect(() => () => setSentId(""), []);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Support &amp; Agreement</h1>
        <button type="button" onClick={() => document.getElementById("support-topic")?.focus()} className={buttonClass}>
          Contact vendor success
        </button>
      </div>

      {/* Two columns from xl: below that the request form needs the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ContactCard />
          <SupportRequestForm
            key={resets}
            sentId={sentId}
            onEdit={() => setSentId("")}
            onSent={(id) => {
              setResets((n) => n + 1);
              setSentId(id);
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <AgreementCard />
          <RecentRequests />
        </div>
      </div>
    </>
  );
}

function ContactCard() {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Contact vendor success</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <p>
          Email:{" "}
          <a href={`mailto:${vendorSuccess.email}`} className="hover:text-brand hover:underline">
            {vendorSuccess.email}
          </a>
        </p>
        <p>
          Phone:{" "}
          <a href={`tel:${vendorSuccess.phone.replaceAll(" ", "")}`} className="hover:text-brand hover:underline">
            {vendorSuccess.phone}
          </a>
        </p>
        <p>Team hours: {vendorSuccess.hours}</p>
      </div>
      {/* Disabled until BRDRS adds support conversations. */}
      <button type="button" disabled className={`mt-5 ${buttonClass} ${disabledClass}`}>
        Start a conversation
      </button>
    </section>
  );
}

type Errors = Partial<Record<"topic" | "subject" | "message", string>>;

function SupportRequestForm({ sentId, onEdit, onSent }: { sentId: string; onEdit: () => void; onSent: (id: string) => void }) {
  const sendSupportRequest = useVendorStore((s) => s.sendSupportRequest);
  const [topic, setTopic] = useState("");
  const [reference, setReference] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<CaseFile | null>(null);
  const [fileError, setFileError] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const attachButton = useRef<HTMLButtonElement>(null);

  function edit<T>(setter: (value: T) => void, field?: keyof Errors) {
    return (value: T) => {
      setter(value);
      if (field) setErrors((e) => ({ ...e, [field]: undefined }));
      onEdit();
    };
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires a change
    if (!file) return;
    if (!acceptedTypes.includes(file.type) || file.size > maxSize) {
      setFileError(`${file.name}: choose a PDF, PNG or JPEG file of 10 MB or less.`);
      return;
    }
    if (attachment?.fileUrl) URL.revokeObjectURL(attachment.fileUrl); // the replaced file can't be opened any more
    setFileError("");
    setAttachment({ fileName: file.name, fileSize: file.size, fileUrl: URL.createObjectURL(file) });
    onEdit();
  }

  function removeFile() {
    if (attachment?.fileUrl) URL.revokeObjectURL(attachment.fileUrl);
    setAttachment(null);
    attachButton.current?.focus();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: Errors = {};
    if (!topic) found.topic = "Choose a topic.";
    if (!subject.trim()) found.subject = "Enter a subject.";
    if (!message.trim()) found.message = "Tell us what you need help with.";
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    onSent(sendSupportRequest({ topic, reference: reference.trim(), subject: subject.trim(), message: message.trim(), attachment }));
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
              onChange={(e) => edit(setTopic, "topic")(e.target.value)}
            >
              <option value="" disabled>
                Choose a topic
              </option>
              {supportTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="support-reference" label="Booking or payout reference">
            <input
              id="support-reference"
              className={inputClass}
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
            value={subject}
            onChange={(e) => edit(setSubject, "subject")(e.target.value)}
          />
        </Field>
        <Field id="support-message" label="Message" error={errors.message}>
          <textarea
            {...control("support-message", errors.message)}
            rows={3}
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
            {attachment ? (
              <>
                <span className="min-w-0 truncate">{attachment.fileName}</span>
                <span className="shrink-0 text-muted">· {formatFileSize(attachment.fileSize)}</span>
                <button
                  type="button"
                  onClick={removeFile}
                  className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                  <span className="sr-only">Remove {attachment.fileName}</span>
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

        <div className="flex flex-wrap items-center gap-3">
          {/* Hidden; the button opens it, so it's reachable by keyboard. */}
          <input ref={fileInput} type="file" accept={acceptedTypes.join(",")} hidden onChange={pickFile} />
          <button
            ref={attachButton}
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-describedby={fileError ? "support-file-error" : undefined}
            className={`flex items-center gap-2 ${buttonClass}`}
          >
            <Paperclip className="size-4" aria-hidden />
            {attachment ? "Replace file" : "Attach file"}
          </button>
          <button type="submit" className={primaryClass}>
            Send request
          </button>
          <p role="status" className="text-sm text-success">
            {sentId && `Request ${sentId} sent. Vendor success will reply by email.`}
          </p>
        </div>
      </form>
    </section>
  );
}

function AgreementCard() {
  const agreement = useVendorStore((s) => s.agreement);

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Vendor agreement</h2>
      <p className="mt-4 text-sm text-success">Active</p>
      <div className="mt-4 flex flex-col gap-4 text-[15px]">
        <p>Business: {agreement.legalName}</p>
        <p>Agreement: {agreement.version}</p>
        <p>Signed: {formatDate(agreement.signedOn)}</p>
        <p>Renewal date: {formatDate(agreement.renewsOn)}</p>
        <p>Signatory: {agreement.signatory}</p>
      </div>
      {/* Disabled until BRDRS provides the signed copy. */}
      <button type="button" disabled className={`mt-5 flex items-center gap-2 ${buttonClass} ${disabledClass}`}>
        <Download className="size-4" aria-hidden />
        Download agreement
      </button>
      <p className="mt-5 text-[13px] text-muted">Refer to your signed agreement for commission and settlement terms.</p>
    </section>
  );
}

const cell = "md:px-4 md:py-3.5";
const headCell = "px-4 py-3 font-normal";

function RecentRequests() {
  const requests = useVendorStore((s) => s.supportRequests);

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Recent support requests</h2>
      {requests.length === 0 ? (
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
              {requests.map((r) => (
                <tr
                  key={r.id}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                >
                  <td className={`whitespace-nowrap ${cell}`}>
                    <span className="font-medium md:font-normal">{r.id}</span>
                    <br />
                    {formatDate(r.sentAt)}
                  </td>
                  <td className={`col-span-2 row-start-2 md:row-auto ${cell}`}>{r.subject}</td>
                  <td className={`text-sm ${r.status === "resolved" ? "text-success" : "text-brand"} ${cell}`}>
                    {supportStatusLabel[r.status]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* Disabled until BRDRS adds support conversations. */}
      <button type="button" disabled className={`mt-5 ${buttonClass} ${disabledClass}`}>
        View conversations
      </button>
    </section>
  );
}

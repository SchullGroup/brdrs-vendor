"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Download, Paperclip, X } from "lucide-react";
import { at } from "@/components/bookings/status";
import { FileLink } from "@/components/file-link";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Pager, Split } from "@/components/parts";
import { Btn, Empty, Lines, Page, RowLink, Sheet, Status, type Tone } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import {
  useCreateSupportRequest,
  useReplyToSupportRequest,
  useSupportOverview,
  useSupportRequest,
  useSupportRequests,
  type Agreement,
  type SupportOverview,
  type SupportRequest,
  type SupportRequestRow,
  type SupportStatus,
  type SupportTopic,
} from "@/lib/api/settings";
import { formatFileSize, formatLongDate } from "@/lib/format";
import { uploadPrivateFile, UploadError } from "@/lib/upload";

const topics: { topic: SupportTopic; label: string }[] = [
  { topic: "BOOKINGS", label: "Bookings and guests" },
  { topic: "PAYMENTS_PAYOUTS", label: "Getting paid" },
  { topic: "LISTING", label: "My listings" },
  { topic: "VERIFICATION", label: "Document checks" },
  { topic: "ACCOUNT", label: "My team or account" },
  { topic: "TECHNICAL", label: "Something isn’t working" },
  { topic: "OTHER", label: "Something else" },
];
const statuses: Record<SupportStatus, { name: string; tone: Tone }> = {
  OPEN: { name: "Sent", tone: "info" },
  IN_PROGRESS: { name: "We’re on it", tone: "warn" },
  RESOLVED: { name: "Solved", tone: "good" },
};
const agreementStatus: Record<Agreement["status"], { name: string; tone: Tone }> = {
  ACTIVE: { name: "In force", tone: "good" },
  EXPIRED: { name: "Ran out", tone: "warn" },
  TERMINATED: { name: "Ended", tone: "bad" },
};

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;
const requestsPageSize = 5;

export function Support() {
  const overview = useSupportOverview();
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState<Pick<SupportRequest, "id" | "subject"> | null>(null);

  return (
    <Page
      title="Support and agreement"
      intro="What you’ve asked us, and what you’ve signed."
      actions={
        <>
          <Btn onClick={() => setAsking(true)}>Ask for help</Btn>
          <Btn kind="soft" to="/help">Read the guides</Btn>
        </>
      }
    >
      <Split
        aside={
          <Loaded query={overview} what="our contact details">
            {({ contact, agreement, agreementVisible }) => (
              <>
                {agreementVisible && <AgreementDetails agreement={agreement} />}
                <Group title="Reach us directly">
                  <Lines
                    rows={[
                      { label: "Email", value: <a href={`mailto:${contact.email}`} className="k-link wrap-anywhere">{contact.email}</a> },
                      ...(contact.phone ? [{ label: "Phone", value: <a href={`tel:${contact.phone.replaceAll(" ", "")}`} className="k-link">{contact.phone}</a> }] : []),
                      { label: "Hours", value: contact.hours },
                    ]}
                  />
                </Group>
              </>
            )}
          </Loaded>
        }
      >
        <Requests onOpen={setOpen} onAsk={() => setAsking(true)} />
      </Split>

      <Sheet side open={asking} onClose={() => setAsking(false)} title="Ask for help">
        <SupportRequestForm
          onCancel={() => setAsking(false)}
          onSent={(request) => {
            toast(`Sent. Your number is ${request.reference}`);
            setAsking(false);
            setOpen(request);
          }}
        />
      </Sheet>
      <Sheet side open={!!open} onClose={() => setOpen(null)} title={open?.subject ?? ""}>
        {open && <Conversation key={open.id} id={open.id} />}
      </Sheet>
    </Page>
  );
}

function Requests({ onOpen, onAsk }: { onOpen: (request: SupportRequestRow) => void; onAsk: () => void }) {
  const [page, setPage] = useState(1);
  const list = useSupportRequests(page, requestsPageSize);
  return (
    <Group title="Your requests" note="Replies come back here.">
      <Loaded query={list} what="your requests">
        {({ requests, pagination }) =>
          requests.length === 0 ? (
            <Empty title="You haven’t asked us anything yet" actions={<Btn onClick={onAsk}>Ask for help</Btn>}>
              Send us a question and the whole conversation stays here.
            </Empty>
          ) : (
            <>
              <div className="k-card flush [&>.k-row-link:first-child]:shadow-none">
                {requests.map((r) => (
                  <RowLink
                    key={r.id}
                    onClick={() => onOpen(r)}
                    title={r.subject}
                    note={`${r.reference}, ${formatLongDate(r.createdAt)}`}
                    end={<Status tone={statuses[r.status].tone}>{statuses[r.status].name}</Status>}
                  />
                ))}
              </div>
              <Pager label="Support request pages" page={page} totalPages={pagination.totalPages} onPage={setPage} />
            </>
          )
        }
      </Loaded>
    </Group>
  );
}

function AgreementDetails({ agreement: a }: { agreement: SupportOverview["agreement"] }) {
  if (!a) {
    return (
      <Group title="Your agreement">
        <p className="leading-relaxed text-(--soft)">We haven’t added it yet. Ask us if you need a copy.</p>
      </Group>
    );
  }
  return (
    <Group title="Your agreement" action={<Status tone={agreementStatus[a.status].tone}>{agreementStatus[a.status].name}</Status>}>
      <Lines
        rows={[
          { label: "Business", value: a.businessName },
          { label: "Agreement", value: a.agreement },
          ...(a.signedAt ? [{ label: "Signed", value: formatLongDate(a.signedAt) }] : []),
          ...(a.signatory ? [{ label: "Signed by", value: a.signatory }] : []),
          ...(a.renewalDate ? [{ label: "Renews", value: formatLongDate(a.renewalDate) }] : []),
        ]}
      />
      <p className="mt-4 text-[15px] leading-relaxed text-(--soft)">{a.note}</p>
      {a.documentUrl && (
        <a href={a.documentUrl} target="_blank" rel="noreferrer" className="k-btn soft mt-4">
          <Download aria-hidden />
          Download agreement
        </a>
      )}
    </Group>
  );
}

type Errors = Partial<Record<"topic" | "subject" | "message", string>>;

function SupportRequestForm({
  onCancel,
  onSent,
}: {
  onCancel: () => void;
  onSent: (request: SupportRequest) => void;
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
  const busy = uploading || create.isPending;

  function edit<T>(setter: (value: T) => void, field?: keyof Errors) {
    return (value: T) => {
      setter(value);
      if (field) setErrors((e) => ({ ...e, [field]: undefined }));
    };
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires a change
    if (!picked) return;
    if (!acceptedTypes.includes(picked.type) || picked.size > maxSize) {
      setFileError(`${picked.name} won’t work. Use a PDF, PNG or JPEG of 10 MB or less.`);
      return;
    }
    setFileError("");
    setFile(picked);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found: Errors = {};
    if (!topic) found.topic = "Pick the closest one.";
    if (subject.trim().length < 3) found.subject = "Add a few words.";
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
        attachments = [
          { name: file.name, objectKey: await uploadPrivateFile(file, { folder: "vendorSupport" }), sizeBytes: file.size },
        ];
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
      { onSuccess: onSent },
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form gap-5">
      <Field id="support-topic" label="What’s it about?" error={errors.topic}>
        <Select {...control("support-topic", errors.topic)} value={topic} onChange={(e) => edit(setTopic, "topic")(e.target.value as SupportTopic)}>
          <option value="" disabled>Choose…</option>
          {topics.map((t) => <option key={t.topic} value={t.topic}>{t.label}</option>)}
        </Select>
      </Field>
      <Field id="support-reference" label="Booking or payout number (optional)" hint="It helps us find the right one.">
        <input id="support-reference" className={inputClass} maxLength={60} placeholder="HM-2091 or PO-1032" value={reference} onChange={(e) => edit(setReference)(e.target.value)} />
      </Field>
      <Field id="support-subject" label="In a few words" error={errors.subject}>
        <input {...control("support-subject", errors.subject)} className={inputClass} maxLength={150} value={subject} onChange={(e) => edit(setSubject, "subject")(e.target.value)} />
      </Field>
      <Field id="support-message" label="What’s happening?" error={errors.message}>
        <textarea {...control("support-message", errors.message)} rows={5} maxLength={4000} className={inputClass} value={message} onChange={(e) => edit(setMessage, "message")(e.target.value)} />
      </Field>

      <div role="group" aria-labelledby="support-attachment-label">
        <p id="support-attachment-label" className="k-legend mb-2">A screenshot or paper (optional)</p>
        {file && (
          <p className="mb-3 flex items-center gap-2 rounded-(--r-sm) bg-(--raise) py-1 pr-1 pl-4">
            <span className="min-w-0 truncate">{file.name}</span>
            <span className="shrink-0 text-(--soft)">{formatFileSize(file.size)}</span>
            <button type="button" disabled={busy} onClick={() => setFile(null)} className="k-x ml-auto shrink-0" aria-label={`Remove ${file.name}`}><X aria-hidden /></button>
          </p>
        )}
        {/* Hidden; the button opens it, so it's reachable by keyboard. */}
        <input ref={fileInput} type="file" accept={acceptedTypes.join(",")} hidden onChange={pickFile} />
        <Btn small kind="soft" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Paperclip aria-hidden />
          {file ? "Swap file" : "Add a file"}
        </Btn>
        <p role={fileError ? "alert" : undefined} className={`mt-2 text-sm ${fileError ? "font-semibold text-(--bad)" : "text-(--soft)"}`}>
          {fileError || "PDF, PNG or JPEG, up to 10 MB. Please don’t send card or bank details."}
        </p>
      </div>

      <Failed error={create.error} fallback="We couldn’t send this. Try again." />
      <div className="k-acts">
        <Btn type="submit" busy={busy}>{uploading ? "Uploading" : "Send"}</Btn>
        <Btn kind="soft" onClick={onCancel}>Cancel</Btn>
      </div>
    </form>
  );
}

function Conversation({ id }: { id: string }) {
  const request = useSupportRequest(id);
  return <Loaded query={request} what="this conversation">{(r) => <Thread request={r} />}</Loaded>;
}

function Thread({ request: r }: { request: SupportRequest }) {
  const timeZone = useMe().vendor.timezone;
  const reply = useReplyToSupportRequest(r.id);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const end = useRef<HTMLLIElement>(null);
  // Start at the newest message.
  useLayoutEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [r.messages.length]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return setError("Write something first.");
    reply.mutate(text, { onSuccess: () => setBody("") });
  }

  return (
    <div className="k-form gap-6">
      <p className="flex flex-wrap items-center gap-3 text-(--soft)">
        <Status tone={statuses[r.status].tone}>{statuses[r.status].name}</Status>
        {r.reference}{r.relatedRef && `, about ${r.relatedRef}`}
      </p>
      <ol className="grid gap-3">
        {r.messages.map((m, i) => {
          const mine = m.authorType === "VENDOR";
          return (
            <li key={m.id} ref={i === r.messages.length - 1 ? end : undefined} className={`max-w-[88%] rounded-(--r) px-5 py-4 ${mine ? "ml-auto bg-(--tint)" : "bg-(--raise)"}`}>
              <p className="text-sm text-(--soft)"><b className="font-semibold text-(--text)">{m.authorName}</b>, {at(m.createdAt, timeZone)}</p>
              <p className="mt-1.5 leading-relaxed wrap-anywhere whitespace-pre-line">{m.body}</p>
              {m.attachments.length > 0 && <ul className="mt-2 grid gap-1 text-[15px]">{m.attachments.map((a, n) => <li key={n}><FileLink file={a} /></li>)}</ul>}
            </li>
          );
        })}
      </ol>
      <form noValidate onSubmit={handleSubmit} className="k-form">
        <Field id="support-reply" label="Reply" error={error || undefined} hint={r.status === "RESOLVED" ? "Replying opens this again." : undefined}>
          <textarea
            {...control("support-reply", error || undefined)}
            rows={3}
            maxLength={4000}
            className={inputClass}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setError("");
            }}
          />
        </Field>
        <Failed error={reply.error} fallback="We couldn’t send your reply. Try again." />
        <div><Btn type="submit" busy={reply.isPending}>Send reply</Btn></div>
      </form>
    </div>
  );
}

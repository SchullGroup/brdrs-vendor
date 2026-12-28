"use client";

import { useRef, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { Tick } from "@/components/parts";
import { Btn } from "@/kit/kit";
import { errorMessage } from "@/lib/api/client";
import { useSubmitDocument, type DocumentType } from "@/lib/api/verification";
import { formatFileSize } from "@/lib/format";
import { uploadPrivateFile, UploadError } from "@/lib/upload";
import { control, Field, inputClass, Select } from "./form-controls";

const documentTypes: { type: DocumentType; label: string; reference: string }[] = [
  { type: "BUSINESS_LICENSE", label: "Business licence", reference: "Business registration number" },
  { type: "TAX_ID", label: "Tax ID", reference: "Tax identification number (optional)" },
];

// The backend accepts PDFs only, up to 20 MB.
const maxSize = 20 * 1024 * 1024;

export function UploadForm({
  branchId,
  type,
  onTypeChange,
  onDone,
}: {
  branchId: string;
  type: DocumentType;
  onTypeChange: (type: DocumentType) => void;
  onDone: () => void;
}) {
  const submit = useSubmitDocument();
  const fileInput = useRef<HTMLInputElement>(null);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const referenceRequired = type === "BUSINESS_LICENSE";
  const busy = uploadPercent !== null || submit.isPending;
  const valid = (!referenceRequired || reference.trim() !== "") && file !== null && confirmed;

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires a change
    if (!picked) return;

    let message: string | null = null;
    if (picked.type !== "application/pdf" || !picked.name.toLowerCase().endsWith(".pdf")) message = "That isn’t a PDF. Save it as one, then try again.";
    else if (picked.size > maxSize) message = "That one is over 20 MB. Try a smaller one.";
    setFileError(message);
    setFile(message ? null : picked);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy || !file) return;
    setError(null);
    setUploadPercent(0);
    let objectKey: string;
    try {
      objectKey = await uploadPrivateFile(file, { folder: "vendorDocuments", onProgress: setUploadPercent });
    } catch (err) {
      setError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
      return;
    } finally {
      setUploadPercent(null);
    }
    submit.mutate(
      {
        branchId,
        type,
        objectKey,
        fileName: file.name,
        fileSizeBytes: file.size,
        registrationNumber: reference.trim() || undefined,
        confirmedValid: true,
      },
      {
        onSuccess: () => {
          setReference("");
          setFile(null);
          setConfirmed(false);
          onDone();
        },
        onError: (err) => setError(errorMessage(err, "We couldn’t send this document. Try again.")),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="k-form gap-5">
      <Field id="upload-type" label="What is it?">
        <Select id="upload-type" value={type} onChange={(e) => onTypeChange(e.target.value as DocumentType)}>
          {documentTypes.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
        </Select>
      </Field>
      <Field id="upload-reference" label={documentTypes.find((t) => t.type === type)?.reference ?? ""}>
        <input {...control("upload-reference")} required={referenceRequired} maxLength={60} className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>
      <div role="group" aria-labelledby="upload-file-label" className="grid gap-3">
        <p id="upload-file-label" className="k-legend">File</p>
        {file && (
          <p className="flex items-center gap-3 rounded-(--r-sm) bg-(--raise) px-4 py-3">
            <FileText className="size-5 shrink-0 text-(--ink)" aria-hidden />
            {/* A long name truncates; the size stays visible. */}
            <span className="min-w-0 truncate font-semibold">{file.name}</span>
            <span className="ml-auto shrink-0 text-[15px] text-(--soft)">{formatFileSize(file.size)}</span>
          </p>
        )}
        {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
        <input ref={fileInput} type="file" accept="application/pdf,.pdf" hidden onChange={pickFile} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Btn small kind="soft" disabled={busy} onClick={() => fileInput.current?.click()}><Upload aria-hidden />{file ? "Choose another" : "Choose a file"}</Btn>
          <p className="text-[15px] text-(--soft)">PDF, up to 20 MB</p>
        </div>
        {fileError && <p role="alert" className="text-sm font-semibold text-(--bad)">{fileError}</p>}
      </div>
      <Tick label="This document is current and valid" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
      {error && <p role="alert" className="text-[15px] text-(--bad)">{error}</p>}
      <div className="k-acts">
        <Btn type="submit" disabled={!valid} busy={busy}>{uploadPercent !== null ? `Uploading ${uploadPercent}%` : "Send for checking"}</Btn>
      </div>
    </form>
  );
}

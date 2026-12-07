"use client";

import { useRef, useState } from "react";
import { ChevronDown, Upload } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import { useSubmitDocument, type DocumentType } from "@/lib/api/verification";
import { formatFileSize } from "@/lib/format";
import { uploadPrivateFile, UploadError } from "@/lib/upload";

const documentTypes: { type: DocumentType; label: string; reference: string }[] = [
  { type: "BUSINESS_LICENSE", label: "Business license", reference: "Business registration number" },
  { type: "TAX_ID", label: "Tax ID", reference: "Tax identification number (optional)" },
];

// The backend accepts PDFs only, up to 20 MB.
const maxSize = 20 * 1024 * 1024;

const inputClass = "h-11 w-full rounded-md border border-line bg-white px-3 text-[15px]";

export function UploadForm({
  branchId,
  branchName,
  type,
  onTypeChange,
}: {
  branchId: string;
  branchName: string;
  type: DocumentType;
  onTypeChange: (type: DocumentType) => void;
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
    if (picked.type !== "application/pdf" || !picked.name.toLowerCase().endsWith(".pdf")) message = "Choose a PDF file.";
    else if (picked.size > maxSize) message = "Choose a file of 20 MB or less.";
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
        },
        onError: (err) => setError(errorMessage(err, "We couldn't submit this document. Try again.")),
      },
    );
  }

  return (
    <section id="upload-form" className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Upload for {branchName}</h2>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <div>
          <label htmlFor="upload-type" className="text-sm font-medium">
            Document type
          </label>
          <div className="relative mt-2">
            <select
              id="upload-type"
              className={`${inputClass} appearance-none pr-10`}
              value={type}
              onChange={(e) => onTypeChange(e.target.value as DocumentType)}
            >
              {documentTypes.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
        </div>

        <div>
          <label htmlFor="upload-reference" className="text-sm font-medium">
            {documentTypes.find((t) => t.type === type)?.reference}
          </label>
          <input
            id="upload-reference"
            required={referenceRequired}
            maxLength={60}
            className={`${inputClass} mt-2`}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>

        <div role="group" aria-labelledby="upload-file-label">
          <p id="upload-file-label" className="text-sm font-medium">
            {file ? "Selected file" : "File"}
          </p>
          {file && (
            <p className={`${inputClass} mt-2 flex items-center`}>
              {/* A long name truncates; the size stays visible. */}
              <span className="min-w-0 truncate">{file.name}</span>
              <span className="shrink-0 whitespace-pre"> · {formatFileSize(file.size)}</span>
            </p>
          )}
          {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
          <input ref={fileInput} type="file" accept="application/pdf,.pdf" hidden onChange={pickFile} />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            aria-describedby={fileError ? "upload-file-error" : "upload-file-hint"}
            className={`${file ? "mt-5" : "mt-2"} flex items-center gap-2 rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Upload className="size-4" aria-hidden />
            {file ? "Choose another file" : "Choose file"}
          </button>
          <p id="upload-file-hint" className="mt-2 text-[13px] text-muted">
            PDF, up to 20 MB
          </p>
          {fileError && (
            <p id="upload-file-error" role="alert" className="mt-1.5 text-sm text-red-600">
              {fileError}
            </p>
          )}
        </div>

        <label className="flex items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            required
            className="size-4 accent-brand"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          This document is current and valid
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!valid || busy}
          className="self-start rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploadPercent !== null ? `Uploading… ${uploadPercent}%` : submit.isPending ? "Submitting…" : "Submit for approval"}
        </button>
      </form>
    </section>
  );
}

"use client";

import { useRef, useState } from "react";
import { ChevronDown, Upload } from "lucide-react";
import { formatFileSize } from "@/lib/format";
import { documentTypeLabel } from "@/lib/labels";
import { requiredDocuments, useVendorStore, type Branch, type DocumentType } from "@/store/vendor-store";

const referenceLabel: Record<DocumentType, string> = {
  business_license: "Business registration number",
  tax_id: "Tax identification number",
};

const acceptedTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024; // spec, open question 4

const inputClass = "h-11 w-full rounded-md border border-line bg-white px-3 text-[15px]";

export function UploadForm({
  branch,
  type,
  onTypeChange,
}: {
  branch: Branch;
  type: DocumentType;
  onTypeChange: (type: DocumentType) => void;
}) {
  const submitDocument = useVendorStore((s) => s.submitDocument);
  const fileInput = useRef<HTMLInputElement>(null);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const valid = reference.trim() !== "" && file !== null && confirmed;

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires a change
    if (!picked) return;

    let error: string | null = null;
    if (!acceptedTypes.includes(picked.type)) error = "Choose a PDF, PNG or JPEG file.";
    else if (picked.size > maxSize) error = "Choose a file of 10 MB or less.";
    setFileError(error);
    setFile(error ? null : picked);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    submitDocument(branch.id, type, reference.trim(), file);
    setReference("");
    setFile(null);
    setConfirmed(false);
  }

  return (
    <section id="upload-form" className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Upload for {branch.name}</h2>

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
              {requiredDocuments.map((t) => (
                <option key={t} value={t}>
                  {documentTypeLabel[t]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
        </div>

        <div>
          <label htmlFor="upload-reference" className="text-sm font-medium">
            {referenceLabel[type]}
          </label>
          <input
            id="upload-reference"
            required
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
          <input ref={fileInput} type="file" accept={acceptedTypes.join(",")} hidden onChange={pickFile} />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-describedby={fileError ? "upload-file-error" : undefined}
            className={`${file ? "mt-5" : "mt-2"} flex items-center gap-2 rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle`}
          >
            <Upload className="size-4" aria-hidden />
            {file ? "Choose another file" : "Choose file"}
          </button>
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

        <button
          type="submit"
          disabled={!valid}
          className="self-start rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Submit for approval
        </button>
      </form>
    </section>
  );
}

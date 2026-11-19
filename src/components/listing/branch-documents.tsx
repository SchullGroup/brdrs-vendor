"use client";

import { CircleAlert } from "lucide-react";
import { formatDate } from "@/lib/format";
import { documentStatusLabel, documentTypeLabel } from "@/lib/labels";
import {
  verificationStatus,
  type Branch,
  type BranchDocument,
  type DocumentStatus,
  type DocumentType,
} from "@/store/vendor-store";

const statusColor: Record<DocumentStatus, string> = {
  approved: "text-success",
  pending_review: "text-brand",
  not_submitted: "text-muted",
};

const rowClass =
  "grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";
const cell = "md:px-4 md:py-[18px]";
const secondaryButton =
  "rounded-md border border-line px-4 py-2 text-center text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50";

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    // Below md each row renders as a stacked card; from md it's a normal table.
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-4 py-3 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">{children}</tbody>
      </table>
    </div>
  );
}

const notVerified = (
  <p className="mt-5 flex gap-3 rounded-md bg-warning-soft px-4 py-3.5 text-[15px]">
    <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
    Not verified. This branch stays a draft until BRDRS approves both documents.
  </p>
);

export function BranchDocuments({
  branch,
  documents,
  onUpload,
}: {
  branch: Branch;
  documents: BranchDocument[];
  onUpload: (type?: DocumentType) => void; // no type = keep the form's current type
}) {
  const approved = verificationStatus(documents) === "approved";

  // Once every document is submitted, list the files, so one picked this session can be opened.
  if (documents.every((d) => d.status !== "not_submitted")) {
    const license = documents.find((d) => d.type === "business_license");

    return (
      <section className="rounded-lg border border-line bg-white p-6">
        <h2 className="text-lg font-semibold">{branch.name} documents</h2>
        {!approved && notVerified}
        <Table headers={["Document", "File", "Uploaded", "Status"]}>
          {documents.map((doc) => (
            <tr key={doc.type} className={rowClass}>
              <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{documentTypeLabel[doc.type]}</td>
              <td className={`col-span-2 break-all ${cell}`}>{doc.fileName}</td>
              <td className={cell}>{doc.uploadedOn && formatDate(doc.uploadedOn)}</td>
              <td className={`text-sm ${statusColor[doc.status]} ${cell}`}>{documentStatusLabel[doc.status]}</td>
            </tr>
          ))}
        </Table>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:gap-5">
          {/* Only files picked this session have a URL; seeded documents have nothing to open. */}
          <button
            type="button"
            disabled={!license?.fileUrl}
            onClick={() => license?.fileUrl && window.open(license.fileUrl, "_blank", "noopener")}
            className={secondaryButton}
          >
            View business license
          </button>
          <button type="button" onClick={() => onUpload()} className={secondaryButton}>
            Replace document
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{branch.name}</h2>
      {notVerified}
      <Table headers={["Required document", "Status", "Action"]}>
        {documents.map((doc) => (
          <tr key={doc.type} className={rowClass}>
            <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{documentTypeLabel[doc.type]}</td>
            <td className={`text-sm ${statusColor[doc.status]} ${cell}`}>{documentStatusLabel[doc.status]}</td>
            <td className={`text-right md:text-left ${cell}`}>
              <button type="button" onClick={() => onUpload(doc.type)} className="hover:text-brand">
                {doc.status === "not_submitted" ? "Upload" : "Replace"}
                <span className="sr-only"> {documentTypeLabel[doc.type]}</span>
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

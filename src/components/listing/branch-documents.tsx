"use client";

import { CircleAlert } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { BranchVerification, DocumentStatus, DocumentType } from "@/lib/api/verification";

const statusLabel: Record<DocumentStatus, string> = {
  NOT_SUBMITTED: "Not submitted",
  SUBMITTED: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const statusColor: Record<DocumentStatus, string> = {
  NOT_SUBMITTED: "text-muted",
  SUBMITTED: "text-brand",
  APPROVED: "text-success",
  REJECTED: "text-red-600",
};

const rowClass =
  "grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";
const cell = "md:px-4 md:py-[18px]";
const secondaryButton =
  "rounded-md border border-line px-4 py-2 text-center text-[15px] font-medium hover:bg-subtle";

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

// BRDRS's message for a branch that isn't approved: not submitted, in review or rejected.
function NotVerified({ message }: { message: string }) {
  return (
    <p className="mt-5 flex gap-3 rounded-md bg-warning-soft px-4 py-3.5 text-[15px]">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
      {message}
    </p>
  );
}

function Status({ status, note }: { status: DocumentStatus; note?: string | null }) {
  return (
    <>
      <span className={statusColor[status]}>{statusLabel[status]}</span>
      {status === "REJECTED" && note && <span className="mt-1 block text-muted">{note}</span>}
    </>
  );
}

export function BranchDocuments({
  branch,
  onUpload,
}: {
  branch: BranchVerification;
  onUpload: (type?: DocumentType) => void; // no type = keep the form's current type
}) {
  const documents = branch.requiredDocuments;
  const approved = branch.verificationStatus === "APPROVED";

  // Once every document is submitted, list the files.
  if (documents.every((d) => d.document)) {
    const license = documents.find((d) => d.type === "BUSINESS_LICENSE")?.document;

    return (
      <section className="rounded-lg border border-line bg-white p-6">
        <h2 className="text-lg font-semibold">{branch.branchName} documents</h2>
        {!approved && <NotVerified message={branch.message} />}
        <Table headers={["Document", "File", "Uploaded", "Status"]}>
          {documents.map((doc) => (
            <tr key={doc.type} className={rowClass}>
              <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{doc.label}</td>
              <td className={`col-span-2 break-all ${cell}`}>{doc.document?.fileName}</td>
              <td className={cell}>{doc.document && formatDate(doc.document.uploadedAt)}</td>
              <td className={`text-sm ${cell}`}>
                <Status status={doc.status} note={doc.document?.reviewNote} />
              </td>
            </tr>
          ))}
        </Table>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:gap-5">
          {license?.fileUrl && (
            <a href={license.fileUrl} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
              View business license
            </a>
          )}
          <button type="button" onClick={() => onUpload()} className={secondaryButton}>
            Replace document
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{branch.branchName}</h2>
      <NotVerified message={branch.message} />
      <Table headers={["Required document", "Status", "Action"]}>
        {documents.map((doc) => (
          <tr key={doc.type} className={rowClass}>
            <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{doc.label}</td>
            <td className={`text-sm ${cell}`}>
              <Status status={doc.status} note={doc.document?.reviewNote} />
            </td>
            <td className={`text-right md:text-left ${cell}`}>
              <button type="button" onClick={() => onUpload(doc.type)} className="hover:text-brand">
                {doc.document ? "Replace" : "Upload"}
                <span className="sr-only"> {doc.label}</span>
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

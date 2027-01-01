"use client";

import { Group } from "@/components/parts";
import { Btn, Notice, Status, Table, type Tone } from "@/kit/kit";
import type { BranchVerification, DocumentStatus, DocumentType } from "@/lib/api/verification";
import { formatDate } from "@/lib/format";

const documentName: Record<DocumentType, string> = { BUSINESS_LICENSE: "Business licence", TAX_ID: "Tax ID" };
const documentStatus: Record<DocumentStatus, { name: string; tone: Tone }> = {
  NOT_SUBMITTED: { name: "Still needed", tone: "warn" },
  SUBMITTED: { name: "Being checked", tone: "info" },
  APPROVED: { name: "Approved", tone: "good" },
  REJECTED: { name: "Send a new one", tone: "bad" },
};

export function BranchDocuments({ branch, onUpload }: { branch: BranchVerification; onUpload: (type: DocumentType) => void }) {
  const approved = branch.verificationStatus === "APPROVED";
  // A place approved from its joining papers has nothing more to send, so a missing one isn’t asked for.
  const standing = (status: DocumentStatus) => (approved && status === "NOT_SUBMITTED" ? { name: "Not needed now", tone: "plain" as const } : documentStatus[status]);
  return (
    <Group title={branch.branchName}>
      {!approved && <div className="mb-4"><Notice tone={branch.verificationStatus === "REJECTED" ? "bad" : branch.verificationStatus === "PENDING" ? "info" : "warn"} title={branch.message} /></div>}
      <div className="k-card flush">
        <Table
          label={`Documents for ${branch.branchName}`}
          rows={branch.requiredDocuments}
          keyOf={(d) => d.type}
          columns={[
            {
              head: "Document",
              cell: (d) => (
                <>
                  <b>{documentName[d.type]}</b>
                  {d.document && (
                    <small className="break-words">
                      {d.document.fileUrl ? <a href={d.document.fileUrl} target="_blank" rel="noopener noreferrer" className="k-link">{d.document.fileName}</a> : d.document.fileName}, added {formatDate(d.document.uploadedAt)}
                    </small>
                  )}
                </>
              ),
            },
            { head: "Status", cell: (d) => <div><Status tone={standing(d.status).tone}>{standing(d.status).name}</Status>{d.status === "REJECTED" && d.document?.reviewNote && <small>{d.document.reviewNote}</small>}</div> },
            { head: "", end: true, cell: (d) => <Btn small kind={d.document ? "ghost" : "soft"} onClick={() => onUpload(d.type)}>{d.document ? "Replace" : "Add"}<span className="sr-only"> {documentName[d.type]}</span></Btn> },
          ]}
        />
      </div>
    </Group>
  );
}

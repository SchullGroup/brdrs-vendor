"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Group, Loaded, Split } from "@/components/parts";
import { Btn, Lines, Notice, Page, Sheet } from "@/kit/kit";
import { toast } from "@/kit/toast";
import type { VerificationStatus } from "@/lib/api/branches";
import { useCurrentBranch } from "@/lib/api/me";
import { useVerification, type DocumentType, type Verification as VerificationData } from "@/lib/api/verification";
import { formatDate } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { BranchDocuments } from "./branch-documents";
import { Insurance } from "./insurance";
import { JoiningPapers } from "./joining-papers";
import { UploadForm } from "./upload-form";

const verificationLabel: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: "Waiting for documents",
  PENDING: "Waiting for approval",
  APPROVED: "Approved",
  REJECTED: "Needs a new document",
};

export function Verification() {
  const verification = useVerification();
  return (
    <Loaded query={verification} what="your documents">
      {(data) => <VerificationContent {...data} />}
    </Loaded>
  );
}

function VerificationContent({ branches, papers, approvalProcess }: VerificationData) {
  const current = useCurrentBranch();
  // The current branch first, then the rest in their usual order.
  const ordered = [...branches].sort((a, b) => Number(b.branchId === current?.id) - Number(a.branchId === current?.id));
  const currentVerification = ordered.find((b) => b.branchId === current?.id);

  // The document the upload form is for. It starts on the first one still needed (not submitted
  // or rejected), or the current branch's business licence when nothing is.
  const [target, setTarget] = useState(() => {
    for (const b of ordered) {
      const needed = b.verificationStatus !== "APPROVED" && b.requiredDocuments.find((d) => d.status === "NOT_SUBMITTED" || d.status === "REJECTED");
      if (needed) return { branchId: b.branchId, type: needed.type };
    }
    return { branchId: ordered[0]?.branchId ?? "", type: "BUSINESS_LICENSE" as DocumentType };
  });
  const [open, setOpen] = useState(false);
  const targetBranch = ordered.find((b) => b.branchId === target.branchId);

  function openForm(branchId?: string, type?: DocumentType) {
    setTarget((t) => ({ branchId: branchId ?? t.branchId, type: type ?? t.type }));
    setOpen(true);
  }

  return (
    <Page
      title="Documents"
      intro="We check these before a place can go live. Guests never see them."
      actions={targetBranch && <Btn onClick={() => openForm()}><Upload aria-hidden />Add a document</Btn>}
    >
      {current && currentVerification?.verificationStatus === "APPROVED" && (
        <Notice tone="good" title={current.status === "LIVE" ? `${current.name} is approved and live` : `${current.name} is approved`}>
          {current.status === "LIVE" ? "There’s nothing you need to do for this one." : currentVerification.message}
        </Notice>
      )}
      <Split
        aside={
          <Group title="Where each place is up to">
            <Lines rows={ordered.map((b) => ({ label: b.branchName, value: <>{verificationLabel[b.verificationStatus]}{b.approvedAt && <span className="block text-sm font-normal text-(--soft)">{formatDate(b.approvedAt)}</span>}</> }))} />
            <p className="mt-4 text-[15px] leading-relaxed text-(--soft)">{approvalProcess}</p>
          </Group>
        }
      >
        {ordered.map((branch) => (
          <BranchDocuments key={branch.branchId} branch={branch} onUpload={(type) => openForm(branch.branchId, type)} />
        ))}
        {!!papers?.length && <JoiningPapers papers={papers} />}
        {LIVE && <Insurance />}
      </Split>
      <Sheet side open={open} onClose={() => setOpen(false)} title={`Add a document for ${targetBranch?.branchName ?? "your business"}`}>
        {LIVE && targetBranch?.verificationStatus === "APPROVED" && (
          <div className="mb-5"><Notice title="This place is already approved">It stays that way while we check the new one. If we have to turn it down, the place comes off your page. Once we’ve approved another, publish it again from Preview.</Notice></div>
        )}
        {targetBranch && (
          // Keyed by branch, so switching branches clears what was entered.
          <UploadForm
            key={targetBranch.branchId}
            branchId={targetBranch.branchId}
            type={target.type}
            onTypeChange={(type) => setTarget((t) => ({ ...t, type }))}
            onDone={() => {
              setOpen(false);
              toast("Sent for checking");
            }}
          />
        )}
      </Sheet>
    </Page>
  );
}

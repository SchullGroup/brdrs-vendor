"use client";

import { useState } from "react";
import { Info, Upload } from "lucide-react";
import type { VerificationStatus } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import { useCurrentBranch } from "@/lib/api/me";
import { useVerification, type BranchVerification, type DocumentType } from "@/lib/api/verification";
import { formatDate } from "@/lib/format";
import { BranchDocuments } from "./branch-documents";
import { UploadForm } from "./upload-form";

const verificationLabel: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: "Awaiting submission",
  PENDING: "In review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

export function Verification() {
  const verification = useVerification();

  return (
    <>
      {verification.isError ? (
        <>
          <h1 className="text-[30px] leading-none font-semibold">Verification</h1>
          <div role="alert" className="mt-6 rounded-lg border border-line bg-white p-6">
            <p className="text-[15px]">{errorMessage(verification.error, "We couldn't load your verification.")}</p>
            <button type="button" onClick={() => verification.refetch()} className={`mt-4 ${buttonClass}`}>
              Try again
            </button>
          </div>
        </>
      ) : !verification.data ? (
        <>
          <h1 className="text-[30px] leading-none font-semibold">Verification</h1>
          <p role="status" className="mt-6 text-[15px] text-muted">
            Loading your verification…
          </p>
        </>
      ) : (
        <VerificationContent branches={verification.data.branches} approvalProcess={verification.data.approvalProcess} />
      )}
    </>
  );
}

function VerificationContent({
  branches,
  approvalProcess,
}: {
  branches: BranchVerification[];
  approvalProcess: string;
}) {
  const current = useCurrentBranch();
  // The current branch first, then the rest in their usual order.
  const ordered = [...branches].sort(
    (a, b) => Number(b.branchId === current?.id) - Number(a.branchId === current?.id),
  );
  const currentVerification = ordered.find((b) => b.branchId === current?.id);

  // The document the upload form is for. It starts on the first one still needed (not submitted
  // or rejected), or the current branch's business license when nothing is.
  const [target, setTarget] = useState(() => {
    for (const b of ordered) {
      const needed = b.requiredDocuments.find((d) => d.status === "NOT_SUBMITTED" || d.status === "REJECTED");
      if (needed) return { branchId: b.branchId, type: needed.type };
    }
    return { branchId: ordered[0]?.branchId ?? "", type: "BUSINESS_LICENSE" as DocumentType };
  });
  const targetBranch = ordered.find((b) => b.branchId === target.branchId);

  // Below 1400px the form sits under the panels, so bring it into view.
  function openForm(branchId?: string, type?: DocumentType) {
    setTarget((t) => ({ branchId: branchId ?? t.branchId, type: type ?? t.type }));
    document.getElementById("upload-form")?.scrollIntoView({ block: "start" });
    document.getElementById("upload-type")?.focus({ preventScroll: true });
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Verification</h1>
        <button
          type="button"
          onClick={() => openForm()}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          <Upload className="size-4" aria-hidden />
          Upload document
        </button>
      </div>

      {current && currentVerification?.verificationStatus === "APPROVED" && (
        <p className="mt-6 flex gap-3 rounded-md bg-brand-soft px-4 py-3.5 text-[15px]">
          <Info className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          {current.status === "LIVE" ? `${current.name} is approved and live.` : currentVerification.message}
        </p>
      )}

      {/* Two columns only from 1400px: below that the tables don't fit beside the right column. */}
      <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          {ordered.map((branch) => (
            <BranchDocuments
              key={branch.branchId}
              branch={branch}
              onUpload={(type) => openForm(branch.branchId, type)}
            />
          ))}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {targetBranch && (
            // Keyed by branch, so switching branches clears what was entered.
            <UploadForm
              key={targetBranch.branchId}
              branchId={targetBranch.branchId}
              branchName={targetBranch.branchName}
              type={target.type}
              onTypeChange={(type) => setTarget((t) => ({ ...t, type }))}
            />
          )}

          <section className="rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Approval process</h2>
            <ul className="mt-5 flex flex-col gap-5 text-[15px]">
              {ordered.map((branch) => (
                <li key={branch.branchId}>
                  {branch.branchName}: {verificationLabel[branch.verificationStatus]}
                  {branch.approvedAt && ` · ${formatDate(branch.approvedAt)}`}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted">{approvalProcess}</p>
          </section>
        </div>
      </div>
    </>
  );
}

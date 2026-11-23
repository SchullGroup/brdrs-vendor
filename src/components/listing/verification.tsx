"use client";

import { useState } from "react";
import { Info, Upload } from "lucide-react";
import { formatDate } from "@/lib/format";
import { verificationStatusLabel } from "@/lib/labels";
import {
  selectCurrentBranch,
  useVendorStore,
  verificationStatus,
  type DocumentType,
} from "@/store/vendor-store";
import { BranchDocuments } from "./branch-documents";
import { UploadForm } from "./upload-form";

export function Verification() {
  const branches = useVendorStore((s) => s.branches);
  const documents = useVendorStore((s) => s.documents);
  const current = useVendorStore(selectCurrentBranch);
  const currentBranchId = useVendorStore((s) => s.session.currentBranchId);

  const docsFor = (branchId: string) => documents.filter((d) => d.branchId === branchId);
  // The current branch first, then the rest in their usual order.
  const ordered = [...branches].sort((a, b) => Number(b.id === current?.id) - Number(a.id === current?.id));
  const currentApproved = current && verificationStatus(docsFor(current.id)) === "approved";

  // The document the upload form is for. It starts on the first one not yet submitted,
  // or the current branch's business license when everything is submitted.
  const [target, setTarget] = useState(() => {
    const missing = ordered.flatMap((b) => docsFor(b.id)).find((d) => d.status === "not_submitted");
    return {
      branchId: missing?.branchId ?? currentBranchId,
      type: missing?.type ?? ("business_license" as DocumentType),
    };
  });
  const targetBranch = branches.find((b) => b.id === target.branchId);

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

      {current && currentApproved && (
        <p className="mt-6 flex gap-3 rounded-md bg-brand-soft px-4 py-3.5 text-[15px]">
          <Info className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          {current.status === "live"
            ? `${current.name} is approved and live.`
            : `${current.name} is approved. Your listing can go live once you publish it.`}
        </p>
      )}

      {/* Two columns only from 1400px: below that the tables don't fit beside the right column. */}
      <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          {ordered.map((branch) => (
            <BranchDocuments
              key={branch.id}
              branch={branch}
              documents={docsFor(branch.id)}
              onUpload={(type) => openForm(branch.id, type)}
            />
          ))}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {targetBranch && (
            // Keyed by branch, so switching branches clears what was entered.
            <UploadForm
              key={targetBranch.id}
              branch={targetBranch}
              type={target.type}
              onTypeChange={(type) => setTarget((t) => ({ ...t, type }))}
            />
          )}

          <section className="rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Approval process</h2>
            <ul className="mt-5 flex flex-col gap-5 text-[15px]">
              {ordered.map((branch) => {
                const status = verificationStatus(docsFor(branch.id));
                return (
                  <li key={branch.id}>
                    {branch.name}: {verificationStatusLabel[status]}
                    {status === "approved" && branch.verifiedOn && ` · ${formatDate(branch.verifiedOn)}`}
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-sm text-muted">
              Submitted documents are reviewed by the BRDRS team. You&apos;ll be notified if anything else is needed.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

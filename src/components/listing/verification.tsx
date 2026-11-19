"use client";

import { Info } from "lucide-react";
import { formatDate } from "@/lib/format";
import { verificationStatusLabel } from "@/lib/labels";
import { selectCurrentBranch, useVendorStore, verificationStatus } from "@/store/vendor-store";
import { BranchDocuments } from "./branch-documents";

export function Verification() {
  const branches = useVendorStore((s) => s.branches);
  const documents = useVendorStore((s) => s.documents);
  const current = useVendorStore(selectCurrentBranch);

  const docsFor = (branchId: string) => documents.filter((d) => d.branchId === branchId);
  // The current branch first, then the rest in their usual order.
  const ordered = [...branches].sort((a, b) => Number(b.id === current?.id) - Number(a.id === current?.id));
  const currentApproved = current && verificationStatus(docsFor(current.id)) === "approved";

  return (
    <>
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
            <BranchDocuments key={branch.id} branch={branch} documents={docsFor(branch.id)} />
          ))}
        </div>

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
    </>
  );
}

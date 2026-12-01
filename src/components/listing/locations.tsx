"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useBranches } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import { useCan, useCurrentBranch } from "@/lib/api/me";
import { BranchAccess } from "./branch-access";
import { BranchForm } from "./branch-form";
import { BranchesTable } from "./branches-table";

export function Locations() {
  const currentBranchId = useCurrentBranch()?.id ?? null;
  const branches = useBranches();
  const can = useCan();
  // null = the form is adding a new branch.
  const [selectedId, setSelectedId] = useState<string | null>(currentBranchId);
  // Bumped on Cancel so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const selected = branches.data?.find((b) => b.id === selectedId) ?? null;

  function cancel() {
    if (selectedId === null) setSelectedId(currentBranchId);
    else setResets((n) => n + 1);
  }

  // Back to the current branch, or the first other one if the current branch was the one deleted.
  function deleted() {
    const next = currentBranchId !== selectedId ? currentBranchId : branches.data?.find((b) => b.id !== selectedId)?.id;
    setSelectedId(next ?? null);
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Locations</h1>
        <button
          type="button"
          disabled={!can("LISTING", "FULL")}
          onClick={() => setSelectedId(null)}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden />
          Add branch
        </button>
      </div>
      {/* Managers can edit branches but not add them; front desk sees the page's view-only note. */}
      {can("LISTING", "EDIT") && !can("LISTING", "FULL") && (
        <p className="mt-3 text-sm text-muted sm:text-right">Only the business owner can add branches.</p>
      )}

      {branches.isError ? (
        <div role="alert" className="mt-6 rounded-lg border border-line bg-white p-6">
          <p className="text-[15px]">{errorMessage(branches.error, "We couldn't load your branches.")}</p>
          <button
            type="button"
            onClick={() => branches.refetch()}
            className="mt-4 rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle"
          >
            Try again
          </button>
        </div>
      ) : !branches.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading your branches…
        </p>
      ) : (
        // Two columns only from 1400px: below that the tables don't fit beside the form.
        <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_440px]">
          <div className="flex min-w-0 flex-col gap-5">
            <BranchesTable branches={branches.data} selectedId={selectedId} onEdit={setSelectedId} />
            <BranchAccess />
          </div>
          <BranchForm
            key={`${selected?.id ?? "new"}-${resets}`}
            branch={selected}
            onSaved={setSelectedId}
            onCancel={cancel}
            onDeleted={deleted}
          />
        </div>
      )}
    </>
  );
}

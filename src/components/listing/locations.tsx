"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useVendorStore } from "@/store/vendor-store";
import { BranchAccess } from "./branch-access";
import { BranchForm } from "./branch-form";
import { BranchesTable } from "./branches-table";

export function Locations() {
  const currentBranchId = useVendorStore((s) => s.session.currentBranchId);
  // null = the form is adding a new branch.
  const [selectedId, setSelectedId] = useState<string | null>(currentBranchId);
  // Bumped on Cancel so the form remounts with the stored values.
  const [resets, setResets] = useState(0);

  function cancel() {
    if (selectedId === null) setSelectedId(currentBranchId);
    else setResets((n) => n + 1);
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Locations</h1>
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          <Plus className="size-4" aria-hidden />
          Add branch
        </button>
      </div>

      {/* Two columns only from 1400px: below that the tables don't fit beside the form. */}
      <div className="mt-6 grid items-start gap-5 min-[1400px]:grid-cols-[1fr_440px]">
        <div className="flex min-w-0 flex-col gap-5">
          <BranchesTable selectedId={selectedId} onEdit={setSelectedId} />
          <BranchAccess />
        </div>
        <BranchForm
          key={`${selectedId ?? "new"}-${resets}`}
          branchId={selectedId}
          onSaved={setSelectedId}
          onCancel={cancel}
        />
      </div>
    </>
  );
}

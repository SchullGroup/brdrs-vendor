import { Plus } from "lucide-react";
import { BranchAccess } from "@/components/listing/branch-access";
import { BranchesTable } from "@/components/listing/branches-table";

export default function Page() {
  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Locations</h1>
        {/* Ticket 03 wires this to the add-branch form. */}
        <button
          type="button"
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          <Plus className="size-4" aria-hidden />
          Add branch
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-5">
        <BranchesTable />
        <BranchAccess />
      </div>
    </>
  );
}

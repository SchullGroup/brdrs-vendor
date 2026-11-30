"use client";

import type { Branch, BranchStatus } from "@/lib/api/branches";

const statusLabel: Record<BranchStatus, string> = { DRAFT: "Draft", LIVE: "Live", PAUSED: "Paused" };

export function BranchesTable({
  branches,
  selectedId,
  onEdit,
}: {
  branches: Branch[];
  selectedId: string | null;
  onEdit: (id: string) => void;
}) {
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Your branches</h2>

      {/* Below md each row renders as a stacked card; from md it's a normal table. */}
      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className="px-4 py-3 font-normal">Branch</th>
              <th className="px-4 py-3 font-normal">Address</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {branches.map((branch) => (
              <tr
                key={branch.id}
                className={`grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 ${
                  branch.id === selectedId ? "bg-brand-soft" : ""
                }`}
              >
                <td className="col-span-2 font-medium md:px-4 md:py-3.5 md:font-normal">{branch.name}</td>
                <td className="col-span-2 md:px-4 md:py-3.5">
                  {[branch.streetAddress, branch.city, branch.country].filter(Boolean).join(", ") || "No address yet"}
                </td>
                <td
                  className={`text-sm md:px-4 md:py-3.5 ${branch.status === "LIVE" ? "text-success" : "text-muted"}`}
                >
                  {statusLabel[branch.status]}
                </td>
                <td className="text-right md:px-4 md:py-3.5 md:text-left">
                  {branch.id === selectedId ? (
                    "Editing"
                  ) : (
                    <button type="button" onClick={() => onEdit(branch.id)} className="hover:text-brand">
                      Edit<span className="sr-only"> {branch.name}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-sm text-muted">Each branch has its own hours, inventory and verification status.</p>
    </section>
  );
}

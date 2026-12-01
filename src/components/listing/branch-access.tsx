"use client";

import Link from "next/link";
import { useBranchAccess } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";

export function BranchAccess() {
  const staff = useBranchAccess();

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Branch access</h2>

      {staff.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(staff.error, "We couldn't load your team.")}</p>
          <button
            type="button"
            onClick={() => staff.refetch()}
            className="mt-4 rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle"
          >
            Try again
          </button>
        </div>
      ) : !staff.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading your team…
        </p>
      ) : (
        // Below md each row renders as a stacked card; from md it's a normal table.
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-3 font-normal">Staff</th>
                <th className="px-4 py-3 font-normal">Role</th>
                <th className="px-4 py-3 font-normal">Locations</th>
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {staff.data.map((member) => (
                <tr
                  key={member.id}
                  className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
                >
                  <td className="col-span-2 font-medium md:px-4 md:py-[18px] md:font-normal">{member.name}</td>
                  <td className="md:px-4 md:py-[18px]">{member.roleLabel}</td>
                  <td className="md:px-4 md:py-[18px]">
                    {member.allBranches ? "All branches" : member.branches.map((b) => b.name).join(", ") || "None"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Link
        href="/settings"
        className="mt-5 block rounded-md border border-line px-4 py-2 text-center text-[15px] font-medium hover:bg-subtle sm:inline-block"
      >
        Manage staff permissions
      </Link>
    </section>
  );
}

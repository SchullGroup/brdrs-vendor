"use client";

import Link from "next/link";
import { staffRoleLabel } from "@/lib/labels";
import { useVendorStore } from "@/store/vendor-store";

export function BranchAccess() {
  const staff = useVendorStore((s) => s.staff);
  const branches = useVendorStore((s) => s.branches);
  const active = staff.filter((member) => member.status === "active");

  const locations = (branchIds: string[]) =>
    branches
      .filter((b) => branchIds.includes(b.id))
      .map((b) => b.name)
      .join(", ");

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Branch access</h2>

      {/* Below md each row renders as a stacked card; from md it's a normal table. */}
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
            {active.map((member) => (
              <tr
                key={member.id}
                className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
              >
                <td className="col-span-2 font-medium md:px-4 md:py-[18px] md:font-normal">{member.name}</td>
                <td className="md:px-4 md:py-[18px]">{staffRoleLabel[member.role]}</td>
                <td className="md:px-4 md:py-[18px]">
                  {member.role === "owner" ? "All branches" : locations(member.branchIds)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Staff & permissions (screen 09) has no route yet. */}
      <Link
        href="/settings"
        className="mt-5 block rounded-md border border-line px-4 py-2 text-center text-[15px] font-medium hover:bg-subtle sm:inline-block"
      >
        Manage staff permissions
      </Link>
    </section>
  );
}

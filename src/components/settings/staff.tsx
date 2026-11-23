"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { accessLevelLabel, staffRoleLabel, staffStatusLabel } from "@/lib/labels";
import { rolePermissions, useVendorStore, type StaffRole } from "@/store/vendor-store";
import { InviteForm } from "./invite-form";
import { StaffForm } from "./staff-form";

const cell = "md:px-4 md:py-3.5";
const tallCell = "md:px-4 md:py-[18px]";
const headCell = "px-4 py-3 font-normal";
// Below md each row renders as a stacked card; from md it's a normal table.
const card = "gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";
const rowClass = `grid grid-cols-3 ${card}`;
// Role and status take the width they need, so "Front-desk" stays on one line.
const staffRowClass = `grid grid-cols-[auto_auto_1fr] ${card}`;
const roles: StaffRole[] = ["owner", "manager", "front_desk"];

export function Staff() {
  const staff = useVendorStore((s) => s.staff);
  // Opens on the first teammate the owner can edit, as the design does.
  const [selectedId, setSelectedId] = useState<string | null>(
    () => staff.find((m) => m.role !== "owner" && m.status === "active")?.id ?? null,
  );
  // Bumped on Cancel so the form remounts with the stored values.
  const [resets, setResets] = useState(0);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Staff &amp; Permissions</h1>
        <button
          type="button"
          onClick={() => document.getElementById("invite-email")?.focus()}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          <Plus className="size-4" aria-hidden />
          Invite staff
        </button>
      </div>

      {/* Two columns from xl: below that the tables don't fit beside the forms. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <StaffTable selectedId={selectedId} onSelect={setSelectedId} />
          <RolePermissions />
        </div>
        <div className="flex flex-col gap-5">
          <StaffForm
            key={`${selectedId}-${resets}`}
            memberId={selectedId}
            onCancel={() => setResets((n) => n + 1)}
            onDeactivated={() => setSelectedId(null)}
          />
          <InviteForm />
        </div>
      </div>
    </>
  );
}

function StaffTable({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string) => void }) {
  const staff = useVendorStore((s) => s.staff);
  // Nothing is sent: the mock only confirms the click.
  const [resent, setResent] = useState<string[]>([]);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Staff accounts</h2>

      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className={headCell}>Name / email</th>
              <th className={headCell}>Role</th>
              <th className={headCell}>Status</th>
              <th className={headCell}>
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {staff.map((member) => {
              const label = member.name || member.email;
              return (
                <tr key={member.id} className={`${staffRowClass} ${member.id === selectedId ? "bg-brand-soft" : ""}`}>
                  <td className={`col-span-3 min-w-0 wrap-break-word ${cell}`}>
                    {/* Invited staff have no name until they create their account. */}
                    {member.name && (
                      <>
                        <span className="font-medium md:font-normal">{member.name}</span>
                        <br />
                      </>
                    )}
                    {member.email}
                  </td>
                  <td className={cell}>{staffRoleLabel[member.role]}</td>
                  <td className={`text-sm ${member.status === "active" ? "text-success" : "text-brand"} ${cell}`}>
                    {staffStatusLabel[member.status]}
                  </td>
                  <td className={`text-right md:text-left ${cell}`}>
                    {member.id === selectedId ? (
                      member.role === "owner" ? "Viewing" : "Editing"
                    ) : member.status === "invited" ? (
                      resent.includes(member.id) ? (
                        <span className="text-muted">Sent</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setResent((ids) => [...ids, member.id])}
                          className="hover:text-brand"
                        >
                          Resend<span className="sr-only"> invitation to {label}</span>
                        </button>
                      )
                    ) : (
                      <button type="button" onClick={() => onSelect(member.id)} className="hover:text-brand">
                        {member.role === "owner" ? "View" : "Edit"}
                        <span className="sr-only"> {label}</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RolePermissions() {
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Role permissions</h2>

      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className={headCell}>Access</th>
              {roles.map((role) => (
                <th key={role} className={headCell}>
                  {staffRoleLabel[role]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {rolePermissions.map(({ area, access }) => (
              <tr key={area} className={rowClass}>
                <td className={`col-span-3 font-medium md:font-normal ${tallCell}`}>{area}</td>
                {roles.map((role) => (
                  <td key={role} className={tallCell}>
                    {/* No column header on the card, so name the role. */}
                    <span className="block text-[13px] text-muted md:hidden">{staffRoleLabel[role]}</span>
                    {accessLevelLabel[access[role]]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import {
  useReactivateStaff,
  useResendInvite,
  useRolePermissions,
  useStaff,
  type StaffMember,
} from "@/lib/api/staff";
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
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

const statusLabel = (m: StaffMember) =>
  m.status === "ACTIVE"
    ? "Active"
    : m.status === "DEACTIVATED"
      ? "Deactivated"
      : m.inviteExpired
        ? "Invitation expired"
        : "Invited";

const statusClass: Record<StaffMember["status"], string> = {
  ACTIVE: "text-success",
  INVITED: "text-brand",
  DEACTIVATED: "text-muted",
};

export function Staff() {
  const staff = useStaff();
  // Deactivated accounts go last, with Reactivate (docs/open-questions.md, Staff & permissions 1).
  const members = staff.data && [
    ...staff.data.filter((m) => m.status !== "DEACTIVATED"),
    ...staff.data.filter((m) => m.status === "DEACTIVATED"),
  ];
  // Opens on the first teammate the owner can edit, as the design does.
  const [pickedId, setPickedId] = useState<string | null | undefined>(undefined);
  const selectedId =
    pickedId !== undefined ? pickedId : (members?.find((m) => m.role !== "OWNER" && m.status === "ACTIVE")?.id ?? null);
  const selected = members?.find((m) => m.id === selectedId) ?? null;
  // Bumped on Cancel and Save so the form remounts with the saved values.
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
          <section className="rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Staff accounts</h2>
            {staff.isError ? (
              <div role="alert" className="mt-5">
                <p className="text-[15px]">{errorMessage(staff.error, "We couldn't load your staff.")}</p>
                <button type="button" onClick={() => staff.refetch()} className={`mt-4 ${buttonClass}`}>
                  Try again
                </button>
              </div>
            ) : !members ? (
              <p role="status" className="mt-5 text-[15px] text-muted">
                Loading your staff…
              </p>
            ) : (
              <StaffTable members={members} selectedId={selectedId} onSelect={setPickedId} />
            )}
          </section>
          <RolePermissions />
        </div>
        <div className="flex flex-col gap-5">
          <StaffForm
            key={`${selected?.id}-${resets}`}
            member={selected}
            onDone={() => setResets((n) => n + 1)}
            onDeactivated={() => setPickedId(null)}
          />
          <InviteForm />
        </div>
      </div>
    </>
  );
}

function StaffTable({
  members,
  selectedId,
  onSelect,
}: {
  members: StaffMember[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const resend = useResendInvite();
  const reactivate = useReactivateStaff();
  const [resent, setResent] = useState<string[]>([]);

  return (
    <>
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
            {members.map((member) => (
              <tr key={member.id} className={`${staffRowClass} ${member.id === selectedId ? "bg-brand-soft" : ""}`}>
                <td className={`col-span-3 min-w-0 wrap-break-word ${cell}`}>
                  <span className="font-medium md:font-normal">{member.name}</span>
                  <br />
                  {member.email}
                </td>
                <td className={cell}>{member.roleLabel}</td>
                <td className={`text-sm ${statusClass[member.status]} ${cell}`}>
                  {statusLabel(member)}
                </td>
                <td className={`text-right md:text-left ${cell}`}>
                  {member.id === selectedId ? (
                    member.role === "OWNER" ? "Viewing" : "Editing"
                  ) : member.status === "INVITED" ? (
                    resent.includes(member.id) ? (
                      <span className="text-muted">Sent</span>
                    ) : resend.isPending && resend.variables === member.id ? (
                      <span className="text-muted">Sending…</span>
                    ) : (
                      <button
                        type="button"
                        disabled={resend.isPending}
                        onClick={() =>
                          resend.mutate(member.id, {
                            onSuccess: ({ emailSent }) => emailSent && setResent((ids) => [...ids, member.id]),
                          })
                        }
                        className="hover:text-brand disabled:text-muted"
                      >
                        Resend<span className="sr-only"> invitation to {member.email}</span>
                      </button>
                    )
                  ) : member.status === "DEACTIVATED" ? (
                    reactivate.isPending && reactivate.variables === member.id ? (
                      <span className="text-muted">Reactivating…</span>
                    ) : (
                      <button
                        type="button"
                        disabled={reactivate.isPending}
                        onClick={() => reactivate.mutate(member.id)}
                        className="hover:text-brand disabled:text-muted"
                      >
                        Reactivate<span className="sr-only"> {member.name}</span>
                      </button>
                    )
                  ) : (
                    <button type="button" onClick={() => onSelect(member.id)} className="hover:text-brand">
                      {member.role === "OWNER" ? "View" : "Edit"}
                      <span className="sr-only"> {member.name}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div role="status" className="mt-3 text-sm text-red-600 empty:hidden">
        {reactivate.error
          ? errorMessage(reactivate.error, "We couldn't reactivate this account. Try again.")
          : resend.error
          ? errorMessage(resend.error, "We couldn't resend the invitation. Try again.")
          : resend.data?.emailSent === false && "The invitation was renewed, but the email couldn't be sent. Try again."}
      </div>
    </>
  );
}

function RolePermissions() {
  const matrix = useRolePermissions();

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Role permissions</h2>

      {matrix.isError ? (
        <div role="alert" className="mt-5">
          <p className="text-[15px]">{errorMessage(matrix.error, "We couldn't load the role permissions.")}</p>
          <button type="button" onClick={() => matrix.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !matrix.data ? (
        <p role="status" className="mt-5 text-[15px] text-muted">
          Loading role permissions…
        </p>
      ) : (
        <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
              <tr>
                <th className={headCell}>Access</th>
                {matrix.data.roles.map(({ role, label }) => (
                  <th key={role} className={headCell}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="flex flex-col gap-3 md:table-row-group">
              {matrix.data.permissions.map(({ area, label, levels }) => (
                <tr key={area} className={rowClass}>
                  <td className={`col-span-3 font-medium md:font-normal ${tallCell}`}>{label}</td>
                  {matrix.data.roles.map(({ role, label: roleLabel }) => (
                    <td key={role} className={tallCell}>
                      {/* No column header on the card, so name the role. */}
                      <span className="block text-[13px] text-muted md:hidden">{roleLabel}</span>
                      {levels[role].label}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

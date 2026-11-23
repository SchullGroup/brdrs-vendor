"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { staffRoleLabel } from "@/lib/labels";
import { useVendorStore, type StaffEdits, type StaffMember } from "@/store/vendor-store";

export const editableRoles = ["manager", "front_desk"] as const;
export const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const buttonClass = "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass = "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50";

type Errors = Partial<Record<"name" | "email" | "branchIds", string>>;

function validate(v: StaffEdits, staff: StaffMember[], id: string): Errors {
  const errors: Errors = {};
  const email = v.email.trim().toLowerCase();
  if (!v.name.trim()) errors.name = "Enter their name.";
  if (!isEmail(email)) errors.email = "Enter an email address, like name@example.com.";
  else if (staff.some((m) => m.id !== id && m.email.toLowerCase() === email))
    errors.email = "Someone on your staff already uses this email.";
  if (v.branchIds.length === 0) errors.branchIds = "Choose at least one branch.";
  return errors;
}

export function StaffForm({
  memberId,
  onCancel,
  onDeactivated,
}: {
  memberId: string | null;
  onCancel: () => void;
  onDeactivated: () => void;
}) {
  const member = useVendorStore((s) => s.staff.find((m) => m.id === memberId));

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{member?.role === "owner" ? "Staff access" : "Edit staff access"}</h2>
      {!member ? (
        <p className="mt-5 text-[15px] text-muted">Choose someone in Staff accounts to edit their access.</p>
      ) : member.role === "owner" ? (
        <OwnerAccess member={member} />
      ) : (
        <AccessForm member={member} onCancel={onCancel} onDeactivated={onDeactivated} />
      )}
    </section>
  );
}

// The owner's access can't be changed here.
function OwnerAccess({ member }: { member: StaffMember }) {
  return (
    <dl className="mt-5 flex flex-col gap-4 text-[15px]">
      {[
        ["Name", member.name],
        ["Email", member.email],
        ["Role", staffRoleLabel.owner],
        ["Branch access", "All branches"],
      ].map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm font-medium">{term}</dt>
          <dd className="mt-1 wrap-break-word">{value}</dd>
        </div>
      ))}
      <p className="text-sm text-muted">Owners have full access to every branch and setting.</p>
    </dl>
  );
}

function AccessForm({
  member,
  onCancel,
  onDeactivated,
}: {
  member: StaffMember;
  onCancel: () => void;
  onDeactivated: () => void;
}) {
  const staff = useVendorStore((s) => s.staff);
  const branches = useVendorStore((s) => s.branches);
  const updateStaff = useVendorStore((s) => s.updateStaff);
  const deactivateStaff = useVendorStore((s) => s.deactivateStaff);

  const [values, setValues] = useState<StaffEdits>(() => ({
    name: member.name,
    email: member.email,
    role: member.role,
    branchIds: member.branchIds,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [confirming, setConfirming] = useState(false);

  const change = (patch: Partial<StaffEdits>) => setValues((v) => ({ ...v, ...patch }));

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(values, staff, member.id);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    updateStaff(member.id, {
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      branchIds: branches.map((b) => b.id).filter((id) => values.branchIds.includes(id)), // in branch order
    });
  }

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="staff-name" label="Name" error={errors.name}>
          <input
            {...control("staff-name", errors.name)}
            className={inputClass}
            value={values.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </Field>

        <Field id="staff-email" label="Email" error={errors.email}>
          <input
            {...control("staff-email", errors.email)}
            type="email"
            className={inputClass}
            value={values.email}
            onChange={(e) => change({ email: e.target.value })}
          />
        </Field>

        <Field id="staff-role" label="Role">
          <Select
            id="staff-role"
            value={values.role}
            onChange={(e) => change({ role: e.target.value as StaffEdits["role"] })}
          >
            {editableRoles.map((role) => (
              <option key={role} value={role}>
                {staffRoleLabel[role]}
              </option>
            ))}
          </Select>
        </Field>

        <fieldset aria-describedby={errors.branchIds ? "staff-branches-error" : undefined}>
          <legend className="text-sm font-medium">Branch access</legend>
          <div className="mt-3 flex flex-col gap-3">
            {branches.map((branch) => (
              <label key={branch.id} className="flex items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-brand"
                  aria-invalid={errors.branchIds ? true : undefined}
                  checked={values.branchIds.includes(branch.id)}
                  onChange={(e) =>
                    change({
                      branchIds: e.target.checked
                        ? [...values.branchIds, branch.id]
                        : values.branchIds.filter((id) => id !== branch.id),
                    })
                  }
                />
                {branch.name}
              </label>
            ))}
          </div>
          {errors.branchIds && (
            <p id="staff-branches-error" className="mt-1.5 text-sm text-red-600">
              {errors.branchIds}
            </p>
          )}
        </fieldset>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} className={buttonClass}>
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Save access
          </button>
        </div>
      </form>

      <div className="mt-5">
        {confirming ? (
          <div role="alertdialog" aria-labelledby="deactivate-title" className="rounded-md border border-line p-4">
            <p id="deactivate-title" className="text-[15px] font-medium">
              Deactivate {member.name}?
            </p>
            <p className="mt-1 text-sm text-muted">They lose access to the portal straight away.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" autoFocus onClick={() => setConfirming(false)} className={buttonClass}>
                Keep account
              </button>
              <button
                type="button"
                onClick={() => {
                  deactivateStaff(member.id);
                  onDeactivated();
                }}
                className={dangerClass}
              >
                Deactivate
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={dangerClass}>
            Deactivate account
          </button>
        )}
      </div>
    </>
  );
}

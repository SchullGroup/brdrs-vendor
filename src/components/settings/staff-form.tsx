"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { useBranches } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import {
  useDeactivateStaff,
  useUpdateStaff,
  type EditableRole,
  type StaffMember,
  type StaffUpdate,
} from "@/lib/api/staff";

export const editableRoles: { role: EditableRole; label: string }[] = [
  { role: "MANAGER", label: "Manager" },
  { role: "FRONT_DESK", label: "Front-desk" },
];
export const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const buttonClass = "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass =
  "rounded-md border border-line px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";

type Values = { name: string; role: EditableRole; branchIds: string[] };
type Errors = Partial<Record<"name" | "branchIds", string>>;

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.name.trim()) errors.name = "Enter their name.";
  if (v.branchIds.length === 0) errors.branchIds = "Choose at least one branch.";
  return errors;
}

export function StaffForm({
  member,
  onDone,
  onDeactivated,
}: {
  member: StaffMember | null;
  onDone: () => void; // after Save or Cancel
  onDeactivated: () => void;
}) {
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{member?.role === "OWNER" ? "Staff access" : "Edit staff access"}</h2>
      {!member ? (
        <p className="mt-5 text-[15px] text-muted">Choose someone in Staff accounts to edit their access.</p>
      ) : member.role === "OWNER" ? (
        <OwnerAccess member={member} />
      ) : (
        <AccessForm member={member} onDone={onDone} onDeactivated={onDeactivated} />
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
        ["Role", member.roleLabel],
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
  onDone,
  onDeactivated,
}: {
  member: StaffMember;
  onDone: () => void;
  onDeactivated: () => void;
}) {
  const branches = useBranches();
  const update = useUpdateStaff();
  const deactivate = useDeactivateStaff();
  const allIds = branches.data?.map((b) => b.id) ?? [];
  // "All branches" shows every branch ticked.
  const savedIds = member.allBranches ? allIds : member.branches.map((b) => b.id);

  const [values, setValues] = useState<Omit<Values, "branchIds">>(() => ({
    name: member.name,
    role: member.role as EditableRole,
  }));
  // null = not touched, so it follows the saved access once the branches load.
  const [pickedIds, setPickedIds] = useState<string[] | null>(null);
  const branchIds = pickedIds ?? savedIds;
  const [errors, setErrors] = useState<Errors>({});
  const [confirming, setConfirming] = useState(false);

  const change = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate({ ...values, branchIds });
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const input: StaffUpdate = { name: values.name.trim(), role: values.role };
    // Sending branches ends "All branches", so only send them when they changed.
    const changed = branchIds.length !== savedIds.length || branchIds.some((id) => !savedIds.includes(id));
    if (changed) input.branchIds = allIds.filter((id) => branchIds.includes(id)); // in branch order
    update.mutate({ id: member.id, input }, { onSuccess: onDone });
  }

  const error = update.error ?? deactivate.error;

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="staff-name" label="Name" error={errors.name}>
          <input
            {...control("staff-name", errors.name)}
            maxLength={120}
            className={inputClass}
            value={values.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </Field>

        {/* The backend doesn't change a staff member's email: it's their sign-in. */}
        <div>
          <p className="text-sm font-medium">Email</p>
          <p className="mt-2 text-[15px] wrap-break-word">{member.email}</p>
        </div>

        <Field id="staff-role" label="Role">
          <Select id="staff-role" value={values.role} onChange={(e) => change({ role: e.target.value as EditableRole })}>
            {editableRoles.map(({ role, label }) => (
              <option key={role} value={role}>
                {label}
              </option>
            ))}
          </Select>
        </Field>

        <fieldset aria-describedby={errors.branchIds ? "staff-branches-error" : undefined}>
          <legend className="text-sm font-medium">Branch access</legend>
          {branches.isError ? (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {errorMessage(branches.error, "We couldn't load your branches.")}
            </p>
          ) : !branches.data ? (
            <p role="status" className="mt-3 text-sm text-muted">
              Loading branches…
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {branches.data.map((branch) => (
                <label key={branch.id} className="flex items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-brand"
                    aria-invalid={errors.branchIds ? true : undefined}
                    checked={branchIds.includes(branch.id)}
                    onChange={(e) =>
                      setPickedIds(e.target.checked ? [...branchIds, branch.id] : branchIds.filter((id) => id !== branch.id))
                    }
                  />
                  {branch.name}
                </label>
              ))}
            </div>
          )}
          {errors.branchIds && (
            <p id="staff-branches-error" className="mt-1.5 text-sm text-red-600">
              {errors.branchIds}
            </p>
          )}
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(error, "We couldn't update this account. Try again.")}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onDone} className={buttonClass}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!branches.data || update.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {update.isPending ? "Saving…" : "Save access"}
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
                disabled={deactivate.isPending}
                onClick={() => deactivate.mutate(member.id, { onSuccess: onDeactivated })}
                className={dangerClass}
              >
                {deactivate.isPending ? "Deactivating…" : "Deactivate"}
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

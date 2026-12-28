"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass } from "@/components/listing/form-controls";
import { Failed, Loaded, Tick } from "@/components/parts";
import { Btn, Lines, PickOne } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useBranches } from "@/lib/api/branches";
import { useUpdateStaff, type EditableRole, type StaffMember, type StaffUpdate } from "@/lib/api/staff";

export const editableRoles: { role: EditableRole; label: string; note: string }[] = [
  { role: "MANAGER", label: "Manager", note: "Runs the day to day: bookings, listings and guests" },
  { role: "FRONT_DESK", label: "Front desk", note: "Looks after bookings and guests" },
];
export const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

type Errors = Partial<Record<"name" | "branchIds", string>>;

function validate(name: string, branchIds: string[]): Errors {
  const errors: Errors = {};
  if (!name.trim()) errors.name = "Enter their name.";
  if (branchIds.length === 0) errors.branchIds = "Pick at least one location.";
  return errors;
}

export function StaffForm(props: { member: StaffMember; onDone: () => void; onDeactivate: () => void }) {
  return props.member.role === "OWNER" ? <OwnerAccess member={props.member} /> : <AccessForm {...props} />;
}

// The owner's access can't be changed here.
const OwnerAccess = ({ member }: { member: StaffMember }) => (
  <div className="k-form gap-6">
    <Lines rows={[{ label: "Email", value: <span className="wrap-anywhere">{member.email}</span> }, { label: "Role", value: member.roleLabel }, { label: "Locations", value: "All of them" }]} />
    <p className="leading-relaxed text-(--soft)">The owner can see and change everything, so there’s nothing to set here.</p>
  </div>
);

function AccessForm({ member, onDone, onDeactivate }: { member: StaffMember; onDone: () => void; onDeactivate: () => void }) {
  const branches = useBranches();
  const update = useUpdateStaff();
  const allIds = branches.data?.map((b) => b.id) ?? [];
  // "All branches" shows every branch ticked.
  const savedIds = member.allBranches ? allIds : member.branches.map((b) => b.id);

  const [name, setName] = useState(member.name);
  const [role, setRole] = useState(member.role as EditableRole);
  // null = not touched, so it follows the saved access once the branches load.
  const [pickedIds, setPickedIds] = useState<string[] | null>(null);
  const branchIds = pickedIds ?? savedIds;
  const [errors, setErrors] = useState<Errors>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found = validate(name, branchIds);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    const input: StaffUpdate = { name: name.trim(), role };
    // Sending branches ends "All branches", so only send them when they changed.
    const changed = branchIds.length !== savedIds.length || branchIds.some((id) => !savedIds.includes(id));
    if (changed) input.branchIds = allIds.filter((id) => branchIds.includes(id)); // in branch order
    update.mutate(
      { id: member.id, input },
      {
        onSuccess: () => {
          toast("Access saved");
          onDone();
        },
      },
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form gap-6">
      <Field id="staff-name" label="Name" error={errors.name}>
        <input {...control("staff-name", errors.name)} maxLength={120} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {/* The backend doesn't change a staff member's email: it's their sign-in. */}
      <p className="-mt-2 text-[15px] text-(--soft)">Signs in with <span className="wrap-anywhere text-(--text)">{member.email}</span></p>

      <div className="grid gap-2">
        <p className="k-legend">Role</p>
        <PickOne label="Role" value={role} onPick={setRole} items={editableRoles.map((r) => ({ id: r.role, title: r.label, note: r.note }))} />
      </div>

      <fieldset aria-describedby={errors.branchIds ? "staff-branches-error" : undefined}>
        <legend className="k-legend mb-1">Locations they can see</legend>
        <Loaded query={branches} what="your locations">
          {(list) =>
            list.map((branch) => (
              <Tick
                key={branch.id}
                label={branch.name}
                aria-invalid={errors.branchIds ? true : undefined}
                checked={branchIds.includes(branch.id)}
                onChange={(e) => setPickedIds(e.target.checked ? [...branchIds, branch.id] : branchIds.filter((id) => id !== branch.id))}
              />
            ))
          }
        </Loaded>
        {errors.branchIds && <p id="staff-branches-error" className="mt-1.5 text-sm font-semibold text-(--bad)">{errors.branchIds}</p>}
      </fieldset>

      <Failed error={update.error} fallback="We couldn’t save this. Try again." />
      <div className="k-acts">
        <Btn type="submit" disabled={!branches.data} busy={update.isPending}>Save access</Btn>
        <Btn kind="soft" onClick={onDone}>Cancel</Btn>
      </div>
      <div className="border-t border-(--line) pt-6">
        <p className="mb-4 leading-relaxed text-(--soft)">Has {member.name.split(" ")[0]} left? Turn off their access and they can’t sign in.</p>
        <Btn kind="ghost" onClick={onDeactivate}>Turn off access</Btn>
      </div>
    </form>
  );
}

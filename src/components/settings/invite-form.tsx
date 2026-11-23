"use client";

import { useState } from "react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { staffRoleLabel } from "@/lib/labels";
import { useVendorStore } from "@/store/vendor-store";
import { editableRoles, isEmail } from "./staff-form";

type Role = (typeof editableRoles)[number];

export function InviteForm() {
  const staff = useVendorStore((s) => s.staff);
  const inviteStaff = useVendorStore((s) => s.inviteStaff);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("front_desk");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    const found = !isEmail(address)
      ? "Enter an email address, like name@example.com."
      : staff.some((m) => m.email.toLowerCase() === address.toLowerCase())
        ? "Someone on your staff already uses this email."
        : "";
    setError(found);
    if (found) return;
    inviteStaff(address, role);
    setSentTo(address);
    setEmail("");
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Invite a teammate</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="invite-email" label="Email address" error={error}>
          <input
            {...control("invite-email", error)}
            type="email"
            className={inputClass}
            placeholder="newstaff@saharakitchen.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field id="invite-role" label="Role">
          <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {editableRoles.map((r) => (
              <option key={r} value={r}>
                {staffRoleLabel[r]}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Send invitation
          </button>
          <p role="status" className="text-sm text-success">
            {sentTo && `Invitation sent to ${sentTo}.`}
          </p>
        </div>
      </form>
    </section>
  );
}

"use client";

import { useState } from "react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import { useInviteStaff, type EditableRole } from "@/lib/api/staff";
import { editableRoles, isEmail } from "./staff-form";

// No branch field in the design: the backend gives invitees every branch, and their access
// can be narrowed once they've accepted.
export function InviteForm() {
  const invite = useInviteStaff();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EditableRole>("FRONT_DESK");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    const found = isEmail(address) ? "" : "Enter an email address, like name@example.com.";
    setError(found);
    setStatus("");
    if (found) return;
    invite.mutate(
      { email: address, role },
      {
        onSuccess: ({ emailSent }) => {
          setStatus(
            emailSent
              ? `Invitation sent to ${address}.`
              : `${address} is invited, but the email couldn't be sent. Use Resend in Staff accounts.`,
          );
          setEmail("");
        },
        onError: (err) => setError(errorMessage(err, "We couldn't send the invitation. Try again.")),
      },
    );
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Invite a teammate</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="invite-email" label="Email address" error={error}>
          <input
            {...control("invite-email", error)}
            type="email"
            maxLength={150}
            className={inputClass}
            placeholder="newstaff@saharakitchen.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field id="invite-role" label="Role">
          <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as EditableRole)}>
            {editableRoles.map(({ role: value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button
            type="submit"
            disabled={invite.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {invite.isPending ? "Sending…" : "Send invitation"}
          </button>
          <p role="status" className="text-sm text-success">
            {status}
          </p>
        </div>
      </form>
    </section>
  );
}

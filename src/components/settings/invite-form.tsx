"use client";

import { useState } from "react";
import { control, Field, inputClass } from "@/components/listing/form-controls";
import { Btn, Notice, PickOne } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { errorMessage } from "@/lib/api/client";
import { useInviteStaff, type EditableRole } from "@/lib/api/staff";
import { tooSoon } from "@/lib/tooSoon";
import { editableRoles, isEmail } from "./staff-form";

// There's no choice of location: the backend gives invitees all of them, and their access
// can be narrowed once they've accepted.
export function InviteForm({ onDone }: { onDone: () => void }) {
  const invite = useInviteStaff();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EditableRole>("FRONT_DESK");
  const [error, setError] = useState("");
  const [unsent, setUnsent] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    const found = isEmail(address) ? "" : "Enter an email address, like name@example.com.";
    setError(found);
    setUnsent("");
    if (found || tooSoon()) return;
    invite.mutate(
      { email: address, role },
      {
        onSuccess: ({ emailSent }) => {
          if (!emailSent) return setUnsent(address);
          toast(`Invitation sent to ${address}`);
          onDone();
        },
        onError: (err) => setError(errorMessage(err, "We couldn’t send the invitation. Try again.")),
      },
    );
  }

  if (unsent) {
    return (
      <Notice tone="warn" alert title={`${unsent} is on your team, but the email didn’t go out`} actions={<Btn small kind="white" onClick={onDone}>Back to your team</Btn>}>
        Press Send again next to their name.
      </Notice>
    );
  }
  return (
    <form noValidate onSubmit={handleSubmit} className="k-form gap-5">
      <Field id="invite-email" label="Their email" error={error} hint="They’ll get a link to set their own password.">
        <input
          {...control("invite-email", error)}
          type="email"
          maxLength={150}
          className={inputClass}
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <PickOne label="Role" value={role} onPick={setRole} items={editableRoles.map((r) => ({ id: r.role, title: r.label, note: r.note }))} />
      <div className="k-acts mt-2">
        <Btn type="submit" busy={invite.isPending}>Send invitation</Btn>
        <Btn kind="soft" onClick={onDone}>Cancel</Btn>
      </div>
    </form>
  );
}

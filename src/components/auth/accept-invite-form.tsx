"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, User } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api/client";
import { useAcceptInvite, useInvitation, type Invitation } from "@/lib/api/staff";
import { fieldClass, inputClass } from "./login-form";

const MIN_LENGTH = 8; // the backend's rule
const primaryClass =
  "mt-8 flex h-12 w-full items-center justify-center rounded-md bg-brand font-semibold text-white hover:bg-brand/90 disabled:opacity-60";

// /vendor/accept-invite?token=… — the link in a staff invitation email.
export function AcceptInviteForm() {
  const token = useSearchParams().get("token") ?? "";
  const invitation = useInvitation(token);
  const accept = useAcceptInvite();

  if (accept.data) {
    return (
      <>
        <h1>You&apos;ve joined {accept.data.vendorName}</h1>
        <p className="mt-2 text-muted">
          Sign in with {accept.data.email}
          {accept.data.existingAccount ? " and your existing password." : " and the password you just chose."}
        </p>
        <Link href="/login" className={primaryClass}>
          Sign in
        </Link>
      </>
    );
  }

  // 400: the link was cut short, so what came with it can't be a code.
  const broken = token === "" || (invitation.error instanceof ApiError && invitation.error.status === 400);
  if (broken || invitation.isError) {
    return (
      <>
        <h1>This invitation can&apos;t be used</h1>
        <p role="alert" className="mt-2 text-muted">
          {broken
            ? "The link is missing its invitation code. Open the link from your email again."
            : errorMessage(invitation.error, "We couldn't load this invitation. Try again.")}
        </p>
        <Link href="/login" className="mt-3 w-fit py-3 text-[15px] font-semibold text-brand hover:underline">
          Go to sign in
        </Link>
      </>
    );
  }

  if (!invitation.data) {
    return (
      <p role="status" className="text-muted">
        Loading your invitation…
      </p>
    );
  }

  return <JoinForm token={token} invitation={invitation.data} accept={accept} />;
}

function JoinForm({
  token,
  invitation,
  accept,
}: {
  token: string;
  invitation: Invitation;
  accept: ReturnType<typeof useAcceptInvite>;
}) {
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (invitation.hasAccount) return accept.mutate({ token });

    const form = new FormData(e.currentTarget);
    const firstName = String(form.get("firstName")).trim();
    const lastName = String(form.get("lastName")).trim();
    const password = String(form.get("password"));
    if (!firstName || !lastName) return setError("Enter your first and last name.");
    if (password.length < MIN_LENGTH) return setError(`Your password must be at least ${MIN_LENGTH} characters.`);
    if (password !== String(form.get("confirm"))) return setError("The passwords don't match.");
    accept.mutate({ token, firstName, lastName, password });
  }

  const shown = error || (accept.error && errorMessage(accept.error, "We couldn't accept the invitation. Try again."));

  return (
    <>
      <h1>Join {invitation.vendorName}</h1>
      <p className="mt-2 text-muted">
        You&apos;ve been invited as {invitation.roleLabel} with {invitation.email}.
        {invitation.hasAccount && " You already have a BRDRS account with this email, so you'll sign in with it."}
      </p>

      <form className="mt-8" noValidate onSubmit={handleSubmit}>
        {!invitation.hasAccount && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="firstName" label="First name" autoComplete="given-name" icon={User} />
              <TextField id="lastName" label="Last name" autoComplete="family-name" icon={User} />
            </div>
            <div className="mt-5">
              <TextField
                id="password"
                label="Password"
                type="password"
                autoComplete="new-password"
                icon={Lock}
                hint={`At least ${MIN_LENGTH} characters.`}
              />
            </div>
            <div className="mt-5">
              <TextField id="confirm" label="Confirm password" type="password" autoComplete="new-password" icon={Lock} />
            </div>
          </>
        )}

        {shown && (
          <p role="alert" className="mt-6 text-sm text-red-600">
            {shown}
          </p>
        )}

        <button type="submit" disabled={accept.isPending} className={primaryClass}>
          {accept.isPending ? "Joining…" : invitation.hasAccount ? "Accept invitation" : "Create account and join"}
        </button>
      </form>
    </>
  );
}

function TextField({
  id,
  label,
  type = "text",
  autoComplete,
  icon: Icon,
  hint,
}: {
  id: string;
  label: string;
  type?: string;
  autoComplete: string;
  icon: typeof User;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className={`mt-1.5 ${fieldClass}`}>
        <Icon aria-hidden className="size-4.5 shrink-0 text-muted" />
        <input
          id={id}
          name={id}
          type={type}
          autoComplete={autoComplete}
          required
          maxLength={type === "password" ? 100 : 60}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={inputClass}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

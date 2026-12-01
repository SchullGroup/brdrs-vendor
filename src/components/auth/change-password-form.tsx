"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { changePassword, signOut } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import { fieldClass, inputClass } from "./login-form";

const MIN_LENGTH = 8; // the backend's rule

// Onboarding emails owners a generated password; every /vendor call is refused until they replace it.
export function ChangePasswordForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (session === null) router.replace("/login");
  }, [session, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const current = String(form.get("current"));
    const next = String(form.get("new"));

    if (next.length < MIN_LENGTH) return setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
    if (next !== String(form.get("confirm"))) return setError("The new passwords don't match.");
    if (next === current) return setError("Your new password must be different from the temporary one.");

    setError("");
    setPending(true);
    try {
      await changePassword(current, next);
      queryClient.clear(); // drop the refused /vendor/me so the portal loads it again
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err, "We couldn't change your password. Try again."));
      setPending(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-muted">You signed in with a temporary password. Set your own to continue.</p>

      <form className="mt-8" onSubmit={handleSubmit}>
        <PasswordField id="current" label="Temporary password" autoComplete="current-password" />
        <PasswordField id="new" label="New password" autoComplete="new-password" hint={`At least ${MIN_LENGTH} characters.`} />
        <PasswordField id="confirm" label="Confirm new password" autoComplete="new-password" />

        {error && (
          <p role="alert" className="mt-6 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-8 h-12 w-full rounded-md bg-brand font-semibold text-white hover:bg-brand/90 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save and continue"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          signOut();
          queryClient.clear();
        }}
        className="mt-6 w-fit text-[15px] font-semibold text-brand hover:underline"
      >
        Sign out
      </button>
    </>
  );
}

export function PasswordField({
  id,
  label,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  autoComplete: string;
  hint?: string;
}) {
  return (
    <div className="mt-5 first:mt-0">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className={`mt-1.5 ${fieldClass}`}>
        <Lock aria-hidden className="size-4.5 shrink-0 text-muted" />
        <input
          id={id}
          name={id}
          type="password"
          autoComplete={autoComplete}
          required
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

"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, KeyRound, Mail } from "lucide-react";
import { requestPasswordReset, resendPasswordResetCode, resetPassword } from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/client";
import { PasswordField } from "./change-password-form";
import { fieldClass, inputClass } from "./login-form";

const MIN_LENGTH = 8; // the backend's rule
const primaryClass = "mt-8 h-12 w-full rounded-md bg-brand font-semibold text-white hover:bg-brand/90 disabled:opacity-60";
const linkClass = "text-[15px] font-semibold text-brand hover:underline disabled:opacity-60";

// The backend's "Invalid or expired OTP" and "Invalid email or OTP" (no such account) both mean the code didn't work.
function resetError(error: unknown) {
  if (error instanceof ApiError && error.status === 400 && /otp/i.test(error.message)) {
    return "That code is wrong or has expired. Check the email, or send a new code.";
  }
  return errorMessage(error, "We couldn't reset your password. Try again.");
}

// /forgot-password: email → 6-digit code and new password → signed-out "done" with a link to sign in.
export function ForgotPasswordForm() {
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [resent, setResent] = useState(false);

  async function sendCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await requestPasswordReset(email.trim());
      setStep("code");
    } catch (err) {
      setError(errorMessage(err, "We couldn't send the code. Try again."));
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setError("");
    setResent(false);
    setPending(true);
    try {
      await resendPasswordResetCode(email.trim());
      setResent(true);
    } catch (err) {
      setError(errorMessage(err, "We couldn't send a new code. Try again."));
    } finally {
      setPending(false);
    }
  }

  async function reset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const code = String(form.get("code")).replace(/\s/g, "");
    const next = String(form.get("new"));

    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email.");
    if (next.length < MIN_LENGTH) return setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
    if (next !== String(form.get("confirm"))) return setError("The new passwords don't match.");

    setError("");
    setResent(false);
    setPending(true);
    try {
      await resetPassword(email.trim(), code, next);
      setStep("done");
    } catch (err) {
      setError(resetError(err));
    } finally {
      setPending(false);
    }
  }

  const errorText = error && (
    <p role="alert" className="mt-6 text-sm text-red-600">
      {error}
    </p>
  );

  if (step === "done") {
    return (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Password changed</h1>
        <p className="mt-2 text-muted">
          Sign in with your new password. It&apos;s also your password in the BRDRS app, if you use it.
        </p>
        <Link
          href="/login"
          className="mt-8 flex h-12 w-full items-center justify-center rounded-md bg-brand font-semibold text-white hover:bg-brand/90"
        >
          Sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <Link href="/login" className="flex w-fit items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft aria-hidden className="size-4" />
        Back to sign in
      </Link>

      {step === "email" ? (
        <>
          <h1 className="mt-8 text-3xl font-bold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-muted">Enter the email you sign in with. We&apos;ll email you a 6-digit code.</p>

          <form className="mt-8" onSubmit={sendCode}>
            <label htmlFor="email" className="text-sm font-medium">
              Business email
            </label>
            <div className={`mt-1.5 ${fieldClass}`}>
              <Mail aria-hidden className="size-4.5 shrink-0 text-muted" />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@business.com"
                required
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {errorText}
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "Sending…" : "Send code"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="mt-8 text-3xl font-bold tracking-tight">Check your email</h1>
          {/* The backend doesn't say whether the email has an account, so neither do we. */}
          <p className="mt-2 text-muted">
            If <span className="font-medium text-ink">{email.trim()}</span> has a BRDRS account, we&apos;ve sent it a
            6-digit code. The code lasts 10 minutes.
          </p>

          <form className="mt-8" onSubmit={reset}>
            <label htmlFor="code" className="text-sm font-medium">
              Code
            </label>
            <div className={`mt-1.5 ${fieldClass}`}>
              <KeyRound aria-hidden className="size-4.5 shrink-0 text-muted" />
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                placeholder="123456"
                required
                className={`${inputClass} tracking-widest`}
              />
            </div>
            <div className="mt-5">
              <PasswordField id="new" label="New password" autoComplete="new-password" hint={`At least ${MIN_LENGTH} characters.`} />
              <PasswordField id="confirm" label="Confirm new password" autoComplete="new-password" />
            </div>
            {errorText}
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "Saving…" : "Reset password"}
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <button type="button" disabled={pending} onClick={resend} className={linkClass}>
              Send a new code
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setStep("email");
                setError("");
                setResent(false);
              }}
              className={linkClass}
            >
              Use a different email
            </button>
          </div>
          <p role="status" className="mt-2 text-sm text-success empty:hidden">
            {resent && "We've sent a new code. Use the newest one."}
          </p>
        </>
      )}
    </>
  );
}

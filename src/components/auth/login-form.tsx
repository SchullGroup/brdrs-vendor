"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, Store } from "lucide-react";
import { signIn } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { partnerSignupUrl } from "./account-picker";

export const fieldClass =
  "flex h-12 items-center gap-2.5 rounded-md border border-line bg-white px-3.5 focus-within:outline-2 focus-within:outline-brand";
export const inputClass = "min-w-0 flex-1 bg-transparent text-[15px] outline-none";

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setPending(true);
    try {
      const session = await signIn(String(form.get("email")), String(form.get("password")), form.has("remember"));
      queryClient.clear(); // nothing cached from an earlier user
      router.push(session.mustChangePassword ? "/change-password" : "/");
    } catch (err) {
      setError(errorMessage(err, "We couldn't sign you in. Try again."));
      setPending(false);
    }
  }

  return (
    <>
      <Link href="/choose-account" className="flex w-fit items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft aria-hidden className="size-4" />
        Change account type
      </Link>

      <p className="mt-8 flex w-fit items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-sm font-semibold text-orange-700">
        <Store aria-hidden className="size-4" />
        Signing in as Vendor
      </p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Sign in to your account</h1>
      <p className="mt-2 text-muted">Manage bookings, listings and payouts for your business.</p>

      <form className="mt-8" onSubmit={handleSubmit}>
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
          />
        </div>

        <label htmlFor="password" className="mt-5 block text-sm font-medium">
          Password
        </label>
        <div className={`mt-1.5 ${fieldClass}`}>
          <Lock aria-hidden className="size-4.5 shrink-0 text-muted" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className={inputClass}
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((shown) => !shown)}
            className="shrink-0 rounded text-muted hover:text-ink"
          >
            {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" name="remember" defaultChecked className="size-4 shrink-0 accent-brand" />
            Keep me signed in for 30 days
          </label>
          {/* MOCK: the backend has no password reset yet. */}
          <button type="button" className="text-[15px] font-semibold text-brand hover:underline">
            Forgot password?
          </button>
        </div>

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
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      {/* MOCK: the backend has no Google sign-in yet. */}
      <button
        type="button"
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-md border border-line font-semibold hover:bg-subtle"
      >
        <GoogleIcon />
        Continue with Google
      </button>

      {/* MOCK: copy from the design; the backend has no two-step sign-in yet. */}
      <div className="mt-6 flex gap-3 rounded-lg border border-line bg-canvas px-4 py-3.5">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" strokeWidth={1.75} />
        <div>
          <p className="text-[15px] font-semibold">We&apos;ll send a 6-digit code to your phone</p>
          <p className="mt-0.5 text-sm text-muted">Two-step sign-in is on for all vendor accounts.</p>
        </div>
      </div>

      <p className="mt-8 text-[15px] text-muted">
        Not a vendor yet?{" "}
        <a href={partnerSignupUrl} className="font-semibold text-brand hover:underline">
          Apply to sell on BRDRS
        </a>
      </p>
    </>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

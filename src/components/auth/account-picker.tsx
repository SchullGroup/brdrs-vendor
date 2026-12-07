"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Store, Users, type LucideIcon } from "lucide-react";

// The organizer app (BRDRS-Organizer). Its home page sends anyone signed out to its sign-in page.
const organizerLoginUrl = process.env.NEXT_PUBLIC_ORGANIZER_LOGIN_URL || "https://brdrs-organizer.vercel.app";

// Where a business applies to sell on BRDRS.
export const partnerSignupUrl = process.env.NEXT_PUBLIC_VENDOR_SIGNUP || "https://brdrs.io/register-business";

type AccountType = "vendor" | "organizer";

type AccountOption = {
  type: AccountType;
  title: string;
  description: string;
  tags: string[];
  icon: LucideIcon;
  iconClass: string;
};

// Copied from BRDRS-Organizer (pages/auth/ChooseAccountPage.tsx). Keep the two in step.
const options: AccountOption[] = [
  {
    type: "vendor",
    title: "Vendor",
    description: "Hotels, restaurants, events and experiences selling on BRDRS",
    tags: ["Bookings", "Payouts", "Listings"],
    icon: Store,
    iconClass: "bg-orange-50 text-orange-500",
  },
  {
    type: "organizer",
    title: "Group Trip Admin",
    description: "Run group trips, collect contributions and manage members and rooms",
    tags: ["Members", "Wallets", "Rooms"],
    icon: Users,
    iconClass: "bg-violet-50 text-violet-600",
  },
];

// Vendors go on to this app's sign-in page; group trip admins leave for the organizer app's.
export function AccountPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<AccountType>("vendor");
  const choice = options.find((option) => option.type === selected)!;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selected === "organizer") window.location.assign(organizerLoginUrl);
    else router.push("/login");
  }

  return (
    <>
      <p className="text-sm font-semibold text-brand">Welcome back</p>
      <h1 id="choose-account-title" className="mt-2 text-3xl font-bold tracking-tight">
        How are you signing in?
      </h1>
      <p className="mt-2 text-muted">Pick your account type so we take you to the right workspace.</p>

      <form className="mt-8" onSubmit={handleSubmit}>
        <fieldset aria-labelledby="choose-account-title" className="space-y-4">
          {options.map((option) => (
            <AccountCard
              key={option.type}
              option={option}
              checked={option.type === selected}
              onSelect={() => setSelected(option.type)}
            />
          ))}
        </fieldset>

        <button
          type="submit"
          className="mt-8 h-12 w-full rounded-md bg-brand font-semibold text-white hover:bg-brand/90"
        >
          Continue as {choice.title}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Signing in to the main BRDRS console?
        <br />
        <a href="https://admin.brdrs.app" className="font-semibold text-brand hover:underline">
          Super admins use admin.brdrs.app
        </a>
      </p>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">New to BRDRS?</p>
          <p className="mt-0.5 text-sm text-muted">List your business or start hosting group trips.</p>
        </div>
        <a
          href={partnerSignupUrl}
          className="shrink-0 rounded-md border border-line px-4 py-2.5 text-center text-[15px] font-semibold hover:bg-subtle"
        >
          Become a partner
        </a>
      </div>
    </>
  );
}

// A radio button drawn as a card; the input itself is visually hidden.
function AccountCard({
  option,
  checked,
  onSelect,
}: {
  option: AccountOption;
  checked: boolean;
  onSelect: () => void;
}) {
  const Icon = option.icon;
  return (
    <label
      className={`relative flex cursor-pointer gap-4 rounded-2xl border p-5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand sm:p-6 ${
        checked ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "border-line hover:bg-canvas"
      }`}
    >
      <input
        type="radio"
        name="account-type"
        value={option.type}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span aria-hidden className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${option.iconClass}`}>
        <Icon className="size-6" />
      </span>
      <span className="min-w-0 flex-1 pr-6">
        <span className="block text-lg font-semibold">{option.title}</span>
        <span className="mt-1 block text-sm text-muted">{option.description}</span>
        <span className="mt-3 flex flex-wrap gap-1.5">
          {option.tags.map((tag) => (
            <span
              key={tag}
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${checked ? "bg-white text-brand" : "bg-subtle text-muted"}`}
            >
              {tag}
            </span>
          ))}
        </span>
      </span>
      <span
        aria-hidden
        className={`absolute top-5 right-5 flex size-6 items-center justify-center rounded-full border-2 transition-colors ${
          checked ? "border-brand bg-brand text-white" : "border-line"
        }`}
      >
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
    </label>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { signOut } from "@/lib/api/auth";
import { useCurrentBranch, useMe } from "@/lib/api/me";

export function BusinessBadge() {
  const business = useMe().vendor.name;
  const branch = useCurrentBranch()?.name;

  return (
    <div className="mt-8 rounded-md bg-subtle px-3 py-2.5">
      <p className="text-[15px] font-medium">{business}</p>
      <p className="mt-0.5 text-[13px] text-muted">{branch}</p>
    </div>
  );
}

// The avatar opens a menu with the user's details and Sign out. A native popover handles Escape and outside clicks.
export function UserMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useMe();
  const name = `${user.firstName} ${user.lastName}`.trim() || user.email;
  const initials = (user.firstName[0] ?? "") + (user.lastName[0] ?? "") || user.email[0];

  function handleSignOut() {
    signOut();
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <>
      <button
        type="button"
        popoverTarget="user-menu"
        aria-label={`Account menu for ${name}`}
        className="flex items-center gap-5 rounded-md"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand uppercase">
          {initials}
        </span>
        <span className="hidden text-sm font-medium sm:inline">{name}</span>
        <ChevronDown aria-hidden className="hidden size-4 text-muted sm:block" />
      </button>

      <div
        id="user-menu"
        popover="auto"
        className="fixed inset-auto top-16 right-4 m-0 w-64 rounded-lg border border-line bg-white p-2 shadow-lg sm:right-8"
      >
        <div className="px-3 py-2">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-[13px] text-muted">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-1 w-full rounded-md px-3 py-2 text-left text-[15px] hover:bg-subtle"
        >
          Sign out
        </button>
      </div>
    </>
  );
}

"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Check, ChevronDown } from "lucide-react";
import { signOut } from "@/lib/api/auth";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { setWorkspace, useWorkspace } from "@/lib/api/workspace";

const branchStatusLabel = { DRAFT: "Draft", LIVE: null, PAUSED: "Paused" } as const;

// The business and branch the portal shows. Opens a list of the user's branches, and their other
// businesses when they belong to several (the backend's x-vendor-id).
export function BusinessSwitcher() {
  const me = useMe();
  const branch = useCurrentBranch();
  const workspace = useWorkspace();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const canSwitch = me.branches.length > 1 || me.memberships.length > 1;

  const summary = (
    <span className="flex items-center gap-2.5">
      {/* Read-only: the backend has no way for a vendor to set it yet. */}
      {me.vendor.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- a logo on the upload service, any host
        <img src={me.vendor.logoUrl} alt="" className="size-8 shrink-0 rounded object-cover" />
      )}
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium">{me.vendor.name}</span>
        <span className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
          <span className="truncate">{branch?.name ?? "No branch"}</span>
          {canSwitch && (
            <ChevronDown aria-hidden className={`size-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
          )}
        </span>
      </span>
    </span>
  );

  if (!canSwitch) return <div className="mt-8 rounded-md bg-subtle px-3 py-2.5">{summary}</div>;

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  function pickBranch(branchId: string) {
    setWorkspace({ ...workspace, branchId });
    close();
  }

  // Every cached answer belongs to the old business, so start again from the overview.
  function pickVendor(vendorId: string) {
    setWorkspace({ vendorId, branchId: null });
    setOpen(false);
    router.push("/");
    queryClient.resetQueries();
  }

  const option = "flex w-full items-center gap-2 rounded px-2 py-2 text-left text-[15px] hover:bg-subtle";

  return (
    <div
      className="mt-8"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="w-full rounded-md bg-subtle px-3 py-2.5 text-left hover:bg-line/60"
      >
        <span className="sr-only">Switch business or branch. Current: </span>
        {summary}
      </button>

      {open && (
        <div id={listId} className="mt-2 rounded-md border border-line bg-white p-1.5">
          {me.branches.length > 1 && (
            <>
              <p className="px-2 pt-1 pb-1 text-xs font-medium text-muted">Branch</p>
              <ul>
                {me.branches.map((b) => {
                  const status = branchStatusLabel[b.status];
                  return (
                    <li key={b.id}>
                      <button
                        type="button"
                        aria-current={b.id === branch?.id ? "true" : undefined}
                        onClick={() => pickBranch(b.id)}
                        className={option}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {b.name}
                          {status && <span className="text-muted"> · {status}</span>}
                        </span>
                        {b.id === branch?.id && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {me.memberships.length > 1 && (
            <>
              <p
                className={`px-2 pb-1 text-xs font-medium text-muted ${
                  me.branches.length > 1 ? "mt-1.5 border-t border-line pt-2.5" : "pt-1"
                }`}
              >
                Business
              </p>
              <ul>
                {me.memberships.map((m) => (
                  <li key={m.vendorId}>
                    <button
                      type="button"
                      aria-current={m.vendorId === me.vendor.id ? "true" : undefined}
                      onClick={() => (m.vendorId === me.vendor.id ? close() : pickVendor(m.vendorId))}
                      className={option}
                    >
                      <span className="min-w-0 flex-1 truncate">{m.vendorName}</span>
                      {m.vendorId === me.vendor.id && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Unread alerts from /vendor/me. There's no list: the backend's /notifications refuses vendor
// sessions (docs/open-questions.md, Notifications 4).
export function NotificationsBell() {
  const unread = useMe().unreadNotifications;
  return (
    <span
      role="img"
      aria-label={unread > 0 ? `Notifications: ${unread} unread` : "Notifications"}
      className="relative"
    >
      <Bell className="size-5.5 text-muted" strokeWidth={1.5} aria-hidden />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -top-1.5 -right-2 h-4 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] leading-4 font-semibold text-white"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </span>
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
        {user.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a user's photo on the upload service, any host
          <img src={user.photoUrl} alt="" className="size-8 rounded-full object-cover" />
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand uppercase">
            {initials}
          </span>
        )}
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

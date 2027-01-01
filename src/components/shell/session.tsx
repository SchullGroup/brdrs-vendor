"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, ChevronDown, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";
import { at } from "@/components/bookings/status";
import { isApplication, isOpen, lookOf, ownsOne, SAMPLES, useBusinesses } from "@/features/joining/businesses";
import { Avatar } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { signOut } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { meQuery, useCurrentBranch, useMe } from "@/lib/api/me";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type VendorNotification,
} from "@/lib/api/notifications";
import { setWorkspace, useWorkspace } from "@/lib/api/workspace";
import { formatLongDate } from "@/lib/format";
import { LIVE } from "@/lib/live";

const branchStatusLabel = { DRAFT: "Draft", LIVE: null, PAUSED: "Paused" } as const;

// The business and branch the portal shows. Opens a list of the user's businesses (the backend's
// x-vendor-id) with the branches of the open one, and the owner's way to all of them and a new one.
export function BusinessSwitcher() {
  const me = useMe();
  const branch = useCurrentBranch();
  const workspace = useWorkspace();
  const saved = useBusinesses();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const owner = me.staff.role === "OWNER" || ownsOne(saved);
  const canSwitch = owner || me.branches.length > 1 || me.memberships.length > 1 || (LIVE && saved.some(isApplication));

  // Businesses sent for review have no membership yet. The demo's sample ones only show beside the sample account.
  const sample = SAMPLES.some((b) => b.id === me.vendor.id);
  const waiting = saved.filter((b) => (LIVE ? isApplication(b) : (b.added || sample) && !me.memberships.some((m) => m.vendorId === b.id)));
  const standing = (id: string) => {
    const b = saved.find((b) => b.id === id), look = b && lookOf(b);
    return !look || look.tone === "good" ? null : look.label;
  };

  const summary = (
    <span className="flex items-center gap-3">
      {/* The logo is set on Profile (02). */}
      <Avatar name={me.vendor.name} src={me.vendor.logoUrl ?? undefined} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{me.vendor.name}</span>
        <span className="block truncate text-[13.5px] text-muted">{standing(me.vendor.id) ?? branch?.name ?? "No branch"}</span>
      </span>
      {canSwitch && <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />}
    </span>
  );

  if (!canSwitch) return <div className="mt-8 rounded-lg bg-subtle p-3">{summary}</div>;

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

  const option = "flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] hover:bg-line";
  const note = (label: string | null) => label && <span className="block truncate text-[13px] text-muted">{label}</span>;

  return (
    <div
      className="mt-8"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault(); // Keeps the phone menu open behind it.
          close();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="w-full cursor-pointer rounded-lg bg-subtle p-3 text-left hover:bg-line"
      >
        <span className="sr-only">Switch business or branch. Current: </span>
        {summary}
      </button>

      {open && (
        <div id={listId} className="mt-2 rounded-lg bg-subtle p-1.5">
          <ul aria-label="Businesses">
            {me.memberships.map((m) => {
              const current = m.vendorId === me.vendor.id;
              return (
                <li key={m.vendorId}>
                  <button
                    type="button"
                    aria-current={current ? "true" : undefined}
                    onClick={() => (current ? close() : pickVendor(m.vendorId))}
                    className={`${option} cursor-pointer ${current ? "font-semibold" : ""}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{m.vendorName}</span>
                      {note(standing(m.vendorId))}
                    </span>
                    {current && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                  </button>
                  {current && me.branches.length > 1 && (
                    <ul aria-label={`Branches of ${m.vendorName}`} className="mb-1.5 ml-5 border-l border-line pl-2">
                      {me.branches.map((b) => (
                        <li key={b.id}>
                          <button
                            type="button"
                            aria-current={b.id === branch?.id ? "true" : undefined}
                            onClick={() => pickBranch(b.id)}
                            className={`${option} min-h-10! cursor-pointer text-[14.5px]! ${b.id === branch?.id ? "" : "text-muted"}`}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {b.name}
                              {branchStatusLabel[b.status] && <span className="text-muted"> ({branchStatusLabel[b.status]?.toLowerCase()})</span>}
                            </span>
                            {b.id === branch?.id && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            {waiting.map((b) => (
              <li key={b.id}>
                <Link href={isOpen(b.standing) ? `/businesses/manage?id=${b.id}` : `/status?business=${b.id}`} onClick={() => setOpen(false)} className={option}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{b.name}</span>
                    {note(standing(b.id))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {owner && (
            <div className="mt-1.5 border-t border-line pt-1.5">
              <Link href="/businesses" onClick={() => setOpen(false)} className={option}>
                <LayoutGrid aria-hidden className="size-4.5 text-muted" />
                See them all together
              </Link>
              <Link href="/businesses/new" onClick={() => setOpen(false)} className={option}>
                <Plus aria-hidden className="size-4.5 text-muted" />
                Add a business
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Links the portal has a page for just as they come, with anything after the "?".
const samePage = /^\/(bookings|messages|listings(\/calendar)?|listing\/verification|payments\/(payouts|payout-settings|statements)|grow(\/(marketing|boost))?|reputation|settings\/(support|close|api-keys)|status|businesses)(\?.*)?$/;

// The backend's links are its own paths; these are the portal's pages for them. Payouts select their
// item in place, so those open the page. Older alerts about a case don't say which kind it is; the title does.
function hrefFor(n: VendorNotification) {
  const link = n.link ?? "";
  if (samePage.test(link)) return link;
  if (link === "/insights/reviews") return "/reputation";
  if (!link && n.metadata?.requestId) return "/bookings/requests";
  const [, area, id] = link.match(/^\/(bookings|messages|listings|payments\/cases|payments\/payouts|settings\/support)\/([\w-]+)$/) ?? [];
  switch (area) {
    case "bookings":
      return `/bookings/${n.metadata?.event === "GROUP_BOOKING_REQUESTS" ? "group" : "details"}?id=${id}`;
    case "messages":
      return `/messages?with=${id}`;
    case "listings":
      return n.metadata?.event === "GUEST_SPECIAL_REQUESTS" ? "/messages?view=questions" : `/listings/manage?id=${id}`;
    case "payments/cases":
      return `/payments/${(n.metadata?.caseType ? n.metadata.caseType === "DISPUTE" : /dispute/i.test(n.title)) ? "dispute" : "refunds"}?id=${id}`;
    case "payments/payouts":
      return "/payments/payouts";
    case "settings/support":
      return `/settings/support?request=${id}`;
    default:
      return null;
  }
}

// The business's own date, the same one every page counts from.
export function Today() {
  return formatLongDate(useMe().today);
}

// The bell opens the newest notifications. The unread count comes from /vendor/me, asked for again every minute.
export function NotificationsBell() {
  const me = useMe();
  useQuery({ ...meQuery, refetchInterval: LIVE && 60_000 });
  const router = useRouter();
  const queryClient = useQueryClient();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const list = useNotifications(open);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const unread = me.unreadNotifications;

  function choose(n: VendorNotification) {
    if (!n.isRead) markRead.mutate(n.recipientId);
    const href = hrefFor(n), other = me.memberships.find((m) => m.vendorId === n.metadata?.vendorId && m.vendorId !== me.vendor.id);
    if (!href) return;
    panel.current?.hidePopover();
    // Another of their businesses: go there first, or this business's pages would open instead.
    if (other) {
      setWorkspace({ vendorId: other.vendorId, branchId: null });
      void queryClient.resetQueries();
      toast(`You’re in ${other.vendorName} now`);
    }
    router.push(href);
  }

  const businessName = (vendorId: string | undefined) =>
    vendorId && vendorId !== me.vendor.id ? me.memberships.find((m) => m.vendorId === vendorId)?.vendorName : undefined;

  return (
    <>
      <button
        type="button"
        popoverTarget="notifications-panel"
        aria-label={unread > 0 ? `Notifications: ${unread} unread` : "Notifications"}
        className="relative -mx-2 grid size-11 place-items-center rounded-full hover:bg-(--raise)"
      >
        <Bell className="size-5.5 text-(--soft)" strokeWidth={1.75} aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-0.5 h-4.5 min-w-4.5 rounded-full bg-(--blue) px-1 text-center text-[11px] leading-4.5 font-bold text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      <div
        ref={panel}
        id="notifications-panel"
        popover="auto"
        onToggle={(e) => setOpen(e.newState === "open")}
        aria-label="Notifications"
        className="fixed inset-auto top-16 right-4 m-0 max-h-[min(32rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-(--surface) text-(--text) shadow-[0_0_0_1px_var(--line-2),0_24px_60px_rgb(0_0_0/.35)] sm:right-8"
      >
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-(--line) bg-(--surface) px-5 py-3">
          <h2 className="text-lg font-bold">Notifications</h2>
          {unread > 0 && (
            <button
              type="button"
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
              className="k-link min-h-11 text-[15px] disabled:opacity-60"
            >
              Mark all as read
            </button>
          )}
        </div>
        {(markAll.error || markRead.error) && (
          <p role="alert" className="px-5 pt-3 text-[15px] text-(--bad)">
            {errorMessage(markAll.error ?? markRead.error, "We couldn’t update your notifications.")}
          </p>
        )}

        {list.isError ? (
          <div role="alert" className="p-4 text-[15px]">
            <p>{errorMessage(list.error, "We couldn’t load your notifications.")}</p>
            <button type="button" onClick={() => list.refetch()} className="k-link mt-2">
              Try again
            </button>
          </div>
        ) : !list.data ? (
          <p role="status" className="p-4 text-[15px] text-muted">
            Loading notifications…
          </p>
        ) : list.data.notifications.length === 0 ? (
          <p className="p-4 text-[15px] text-muted">Nothing yet. New bookings, payouts and reviews show up here.</p>
        ) : (
          <ul className="divide-y divide-(--line)">
            {list.data.notifications.map((n) => {
              const business = businessName(n.metadata?.vendorId);
              return (
                <li key={n.recipientId}>
                  <button
                    type="button"
                    onClick={() => choose(n)}
                    className="flex w-full cursor-pointer gap-3 px-5 py-3.5 text-left hover:bg-(--raise)"
                  >
                    <span
                      aria-hidden
                      className={`mt-2 size-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-(--ink)"}`}
                    />
                    <span className="min-w-0">
                      <span className={`block text-[15px] leading-snug ${n.isRead ? "" : "font-semibold"}`}>
                        {!n.isRead && <span className="sr-only">Unread: </span>}
                        {n.title}
                      </span>
                      <span className="mt-0.5 block text-sm break-words text-muted">{n.body}</span>
                      <span className="mt-1 block text-[13px] text-muted">
                        {at(n.createdAt, me.vendor.timezone)}
                        {business && `, ${business}`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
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
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-3 rounded-full"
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
        className="fixed inset-auto top-16 right-4 m-0 w-64 rounded-xl bg-(--surface) p-2 text-(--text) shadow-[0_0_0_1px_var(--line-2),0_24px_60px_rgb(0_0_0/.35)] sm:right-8"
      >
        <div className="px-3 py-2">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-[13px] text-muted">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-1 min-h-11 w-full cursor-pointer rounded-md px-3 py-2 text-left text-[15px] font-medium hover:bg-(--raise)"
        >
          Sign out
        </button>
      </div>
    </>
  );
}

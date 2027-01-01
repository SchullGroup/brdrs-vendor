"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarCheck, CircleHelp, House, MessageCircle, Rocket, Settings, Star, Store, WalletMinimal } from "lucide-react";
import { api } from "@/lib/api/client";
import { useCan } from "@/lib/api/me";
import { LIVE } from "@/lib/live";

const navItems: { href: string; label: string; icon: typeof House; also?: string[] }[] = [
  { href: "/", label: "Overview", icon: House },
  { href: "/bookings", label: "Bookings", icon: CalendarCheck },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/listings", label: "Listings", icon: Store, also: ["/listing"] },
  { href: "/payments", label: "Payments", icon: WalletMinimal },
  { href: "/reputation", label: "Reviews", icon: Star, also: ["/insights/reviews"] },
  { href: "/grow", label: "Grow", icon: Rocket },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/help", label: "Help", icon: CircleHelp },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Where each section opens for this role, or null when the role can't see it. Trends show takings, so they
// need payments access. The team page needs account access, so Settings opens on another tab without it.
function useLanding() {
  const can = useCan();
  return (href: string) => {
    if (href === "/payments") return can("PAYMENTS") ? "/payments/earnings" : null;
    if (href === "/grow") return can("LISTING", "EDIT") ? href : null;
    if (href === "/insights") return can("PAYMENTS") ? href : null;
    if (href === "/settings") return can("ACCOUNT") ? href : "/settings/notifications";
    return href;
  };
}

const within = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

// The most specific item wins, so /insights/reviews lights Reviews and not Insights.
function activeItem(pathname: string) {
  return navItems
    .flatMap((item) => [item.href, ...(item.also ?? [])].map((href) => ({ href, item })))
    .filter(({ href }) => within(href, pathname))
    .sort((a, b) => b.href.length - a.href.length)[0]?.item;
}

// Conversations with something new in them. Everything the messages page does asks for it again.
function useUnread() {
  const can = useCan();
  return useQuery({
    queryKey: ["messages", "unread"],
    enabled: LIVE && can("BOOKINGS"),
    queryFn: () => api.get<{ conversations: number }>("/vendor/messages/unread"),
    refetchInterval: 60_000,
  }).data?.conversations;
}

export function SidebarNav() {
  const pathname = usePathname();
  const landing = useLanding();
  const unread = useUnread();

  return (
    <nav aria-label="Main" className="k-nav mt-6 flex flex-col gap-0.5">
      {navItems.map(({ href, label, icon: Icon }) => {
        const target = landing(href);
        if (!target) return null;
        const active = activeItem(pathname)?.href === href;
        return (
          <Link
            key={href}
            href={target}
            aria-current={active ? "page" : undefined}
          >
            <Icon aria-hidden />
            {label}
            {href === "/messages" && !!unread && (
              <span className="ml-auto text-[13px] font-semibold tabular-nums">
                {unread > 99 ? "99+" : unread}
                <span className="sr-only"> with new messages</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Pages about the whole account, which have no place in the menu. */
const elsewhere: [string, string][] = [["/businesses", "Your businesses"], ["/status", "Application"], ["/screens", "Every screen"]];

export function SectionTitle() {
  const pathname = usePathname();
  const label = activeItem(pathname)?.label ?? elsewhere.find(([start]) => pathname.startsWith(start))?.[1];
  return <p className="text-[15px] font-semibold text-muted">{label}</p>;
}

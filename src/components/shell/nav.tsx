"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCan } from "@/lib/api/me";

const navItems = [
  { href: "/", label: "Overview" },
  { href: "/listing", label: "Listing" },
  { href: "/bookings", label: "Bookings" },
  { href: "/payments", label: "Payments" },
  { href: "/insights", label: "Insights" },
  { href: "/settings", label: "Settings" },
];

// Where each section opens for this role, or null when the role can't see it. Trends need
// payments access and Staff & permissions account access, so those sections open on another tab.
function useLanding() {
  const can = useCan();
  return (href: string) => {
    if (href === "/payments") return can("PAYMENTS") ? href : null;
    if (href === "/insights") return can("PAYMENTS") ? href : "/insights/reviews";
    if (href === "/settings") return can("ACCOUNT") ? href : "/settings/notifications";
    return href;
  };
}

function isActive(href: string, pathname: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav() {
  const pathname = usePathname();
  const landing = useLanding();

  return (
    <nav className="mt-8 flex flex-col gap-1.5">
      {navItems.map(({ href, label }) => {
        const target = landing(href);
        if (!target) return null;
        const active = isActive(href, pathname);
        return (
          <Link
            key={href}
            href={target}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 items-center rounded-md px-3 text-[15px] ${
              active
                ? "bg-brand-soft font-medium text-brand"
                : "text-ink hover:bg-subtle"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SectionTitle() {
  const pathname = usePathname();
  const item = navItems.find(({ href }) => isActive(href, pathname));

  return <p className="text-[15px] text-muted">{item?.label}</p>;
}

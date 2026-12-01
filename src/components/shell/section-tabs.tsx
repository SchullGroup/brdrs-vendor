"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCan, type AccessArea } from "@/lib/api/me";

type Tab = { href: string; label: string; area?: AccessArea }; // area: the role needs to see it

// The active tab is the longest href the path starts with, so tabs stay active on their
// sub-routes (/listing/products/new, /bookings/details) without matching their siblings.
function activeHref(tabs: Tab[], pathname: string) {
  return tabs
    .map((t) => t.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export function SectionTabs({ label, tabs: allTabs }: { label: string; tabs: Tab[] }) {
  const can = useCan();
  const tabs = allTabs.filter((t) => !t.area || can(t.area));
  const active = activeHref(tabs, usePathname());

  return (
    // Scrolls sideways on narrow screens; the bleed lets tabs scroll to the screen edge.
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-6 border-b border-line whitespace-nowrap">
        {tabs.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === active ? "page" : undefined}
              className={`-mb-px block border-b-2 pt-1 pb-3 text-[15px] ${
                href === active ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

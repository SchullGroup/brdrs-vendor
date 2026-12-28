"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCan, type AccessArea } from "@/lib/api/me";

// area: the role needs to see it. also: pages that belong to this tab but live at another address.
export type Tab = { href: string; label: string; area?: AccessArea; also?: string[] };

// The active tab is the longest address the path starts with, so tabs stay active on their
// sub-routes (/listing/locations/new, /bookings/details) without matching their siblings.
function activeHref(tabs: Tab[], pathname: string) {
  return tabs
    .flatMap((t) => [t.href, ...(t.also ?? [])].map((start) => ({ start, href: t.href })))
    .filter(({ start }) => pathname === start || pathname.startsWith(`${start}/`))
    .sort((a, b) => b.start.length - a.start.length)[0]?.href;
}

export function SectionTabs({ label, tabs: allTabs }: { label: string; tabs: Tab[] }) {
  const can = useCan();
  const tabs = allTabs.filter((t) => !t.area || can(t.area));
  const active = activeHref(tabs, usePathname());
  const row = useRef<HTMLElement>(null);
  // On a phone the row scrolls, so bring the tab you're on into view.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (row.current && tab) row.current.scrollLeft = tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  return (
    // The bleed lets tabs scroll to the screen edge on phones.
    <nav ref={row} aria-label={label} className="k-tabs relative -mx-4 px-4 sm:mx-0 sm:px-0">
      {tabs.map(({ href, label }) => (
        <Link key={href} href={href} className="k-tab" aria-current={href === active ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

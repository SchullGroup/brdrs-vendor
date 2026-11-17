"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/listing", label: "Profile" },
  { href: "/listing/photos", label: "Photos & amenities" },
  { href: "/listing/products", label: "Products & pricing" },
  { href: "/listing/locations", label: "Locations" },
  { href: "/listing/verification", label: "Verification" },
  { href: "/listing/preview", label: "Preview" },
];

export function ListingTabs() {
  const pathname = usePathname();

  return (
    // Scrolls sideways on narrow screens; the bleed lets tabs scroll to the screen edge.
    <nav aria-label="Listing" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-6 border-b border-line whitespace-nowrap">
        {tabs.map(({ href, label }) => {
          // Exact match, so Profile ("/listing") isn't active on its siblings.
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px block border-b-2 pt-1 pb-3 text-[15px] ${
                  active ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

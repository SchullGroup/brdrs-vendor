"use client";

import Link from "next/link";
import { CalendarDays, Download, Store } from "lucide-react";
import { useCan } from "@/lib/api/me";

// Availability (13) and Reports (20) have no routes yet, so those link to their sections.
const actions = [
  { href: "/bookings", label: "Manage availability", Icon: CalendarDays },
  { href: "/listing", label: "Edit public listing", Icon: Store },
  { href: "/payments", label: "Download financial report", Icon: Download },
];

export function QuickActions() {
  const can = useCan();
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Quick actions</h2>
      <div className="mt-5 flex flex-wrap gap-5">
        {actions
          .filter(({ href }) => can("PAYMENTS") || !href.startsWith("/payments"))
          .map(({ href, label, Icon }) => (
            <Link
              key={label}
              href={href}
              className="flex w-full items-center justify-center gap-2.5 rounded-md border border-line px-4 py-2 text-[15px] font-medium whitespace-nowrap hover:bg-subtle sm:w-auto"
            >
              <Icon className="size-4 text-muted" aria-hidden />
              {label}
            </Link>
          ))}
      </div>
    </section>
  );
}

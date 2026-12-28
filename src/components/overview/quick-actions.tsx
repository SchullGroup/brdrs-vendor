"use client";

import { CalendarOff, Download, Flag, Tag, UserX } from "lucide-react";
import { Group } from "@/components/parts";
import { KitLink } from "@/kit/link";
import { useCan, type AccessArea } from "@/lib/api/me";

const actions: { href: string; label: string; Icon: typeof Tag; area: AccessArea }[] = [
  { href: "/bookings/availability", label: "Block a date", Icon: CalendarOff, area: "BOOKINGS" },
  { href: "/bookings/no-show", label: "Mark a no-show", Icon: UserX, area: "BOOKINGS" },
  { href: "/bookings/report", label: "Report a problem", Icon: Flag, area: "BOOKINGS" },
  { href: "/listings", label: "Change a price", Icon: Tag, area: "LISTING" },
  { href: "/payments/reports", label: "Download a report", Icon: Download, area: "PAYMENTS" },
];

export function QuickActions() {
  const can = useCan();
  return (
    <Group title="Shortcuts">
      <ul className="-mx-3 grid">
        {actions.filter(({ area }) => can(area)).map(({ href, label, Icon }) => (
          <li key={href}>
            <KitLink to={href} className="flex min-h-12 items-center gap-3.5 rounded-(--r-sm) px-3 font-medium transition-colors focus-visible:outline-3 focus-visible:outline-(--ink) [@media(hover:hover)]:hover:bg-(--raise)">
              <Icon aria-hidden className="size-5 text-(--soft)" />
              {label}
            </KitLink>
          </li>
        ))}
      </ul>
    </Group>
  );
}

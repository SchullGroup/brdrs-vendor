import { Suspense } from "react";
import { io } from "next/cache";
import { Bell, ChevronDown } from "lucide-react";
import { MobileNav } from "./mobile-nav";
import { SectionTitle } from "./nav";
import { UserBadge } from "./session";
import { SidebarContent } from "./sidebar";

const dateParts = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Lagos",
});

// Request-time value, so it must stay out of the prerendered shell.
async function Today() {
  await io();
  const p = Object.fromEntries(
    dateParts.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

export function TopBar() {
  return (
    <header className="flex h-18 shrink-0 items-center justify-between border-b border-line bg-white px-4 sm:px-8">
      <div className="flex items-center gap-3">
        <MobileNav>
          <SidebarContent />
        </MobileNav>
        <SectionTitle />
      </div>

      <div className="flex items-center gap-5">
        <p className="hidden text-sm text-muted sm:block">
          <Suspense>
            <Today />
          </Suspense>
        </p>

        <Bell
          className="size-5.5 text-muted"
          strokeWidth={1.5}
          aria-label="Notifications"
        />

        <UserBadge />
        <ChevronDown className="hidden size-4 text-muted sm:block" />
      </div>
    </header>
  );
}

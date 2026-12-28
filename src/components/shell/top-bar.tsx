import { Suspense } from "react";
import { io } from "next/cache";
import { formatLongDate } from "@/lib/format";
import { ThemeButton } from "@/kit/ThemeButton";
import { MobileNav } from "./mobile-nav";
import { SectionTitle } from "./nav";
import { NotificationsBell, UserMenu } from "./session";
import { SidebarContent } from "./sidebar";

// Request-time value, so it must stay out of the prerendered shell.
async function Today() {
  await io();
  return formatLongDate(new Date().toISOString());
}

export function TopBar() {
  return (
    <header className="flex h-18 shrink-0 items-center justify-between px-4 sm:px-8">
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

        <ThemeButton />

        <NotificationsBell />

        <UserMenu />
      </div>
    </header>
  );
}

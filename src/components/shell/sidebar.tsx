import { CircleHelp } from "lucide-react";
import { SidebarNav } from "./nav";
import { BusinessSwitcher } from "./session";

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-white px-5 pt-8 pb-6 lg:flex">
      <SidebarContent />
    </aside>
  );
}

// Shared by the desktop sidebar and the mobile drawer.
export function SidebarContent() {
  return (
    <>
      <p className="text-[26px] leading-none font-bold text-brand">BRDRS</p>

      <BusinessSwitcher />

      <SidebarNav />

      <div className="mt-auto">
        <p className="flex items-center gap-2.5 text-sm text-muted">
          <CircleHelp className="size-4.5" strokeWidth={1.5} />
          Contact support
        </p>
        <p className="mt-9 text-xs text-muted">Vendor Admin Portal</p>
      </div>
    </>
  );
}

import { ChevronDown, CircleHelp } from "lucide-react";
import { mockSession } from "@/lib/mock-session";
import { SidebarNav } from "./nav";

export function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-white px-5 pt-8 pb-6">
      <p className="text-[26px] leading-none font-bold text-brand">BRDRS</p>

      <div className="mt-8 rounded-md bg-subtle px-3 py-2.5">
        <p className="text-[15px] font-medium">{mockSession.business}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
          {mockSession.branch}
          <ChevronDown className="size-3" />
        </p>
      </div>

      <SidebarNav />

      <div className="mt-auto">
        <p className="flex items-center gap-2.5 text-sm text-muted">
          <CircleHelp className="size-4.5" strokeWidth={1.5} />
          Contact support
        </p>
        <p className="mt-9 text-xs text-muted">Vendor Admin Portal</p>
      </div>
    </aside>
  );
}

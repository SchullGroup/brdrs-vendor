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
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
            <path
              d="m3 4.5 3 3 3-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>
        </p>
      </div>

      <SidebarNav />

      <div className="mt-auto">
        <p className="flex items-center gap-2.5 text-sm text-muted">
          <svg viewBox="0 0 20 20" className="size-4.5" aria-hidden>
            <g fill="none" stroke="currentColor" strokeWidth="1.4">
              <circle cx="10" cy="10" r="8" />
              <path d="M7.8 7.8a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5v.4" />
            </g>
            <circle cx="10" cy="14.4" r=".9" fill="currentColor" />
          </svg>
          Contact support
        </p>
        <p className="mt-9 text-xs text-muted">Vendor Admin Portal</p>
      </div>
    </aside>
  );
}

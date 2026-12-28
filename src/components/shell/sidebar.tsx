import Image from "next/image";
import { SidebarNav } from "./nav";
import { BusinessSwitcher } from "./session";

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-line px-4 pt-7 pb-6 lg:flex">
      <SidebarContent />
    </aside>
  );
}

// Shared by the desktop sidebar and the mobile drawer.
export function SidebarContent() {
  return (
    <>
      <Image src="/brand/brdrs.png" alt="BRDRS for vendors" width={90} height={42} className="brand-img ml-4 self-start" priority />

      <BusinessSwitcher />

      <SidebarNav />
    </>
  );
}

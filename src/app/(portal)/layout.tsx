import { AuthGate } from "@/components/shell/auth-gate";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { AccountBanner } from "@/features/joining/banner";
import { Toasts } from "@/kit/kit";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <Sidebar />
      <div className="k-canvas flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-9 [&>.k-notice]:mb-7"><AccountBanner />{children}</main>
      </div>
      <Toasts />
    </AuthGate>
  );
}

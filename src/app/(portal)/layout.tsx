import { AuthGate } from "@/components/shell/auth-gate";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { AccountBanner } from "@/features/joining/banner";
import { Toasts } from "@/kit/kit";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <a href="#page" className="sr-only z-50 rounded-full bg-(--text) font-semibold text-(--canvas) focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-5 focus:py-3">Skip to the page</a>
      <Sidebar />
      <div className="k-canvas flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main id="page" tabIndex={-1} className="flex-1 outline-0 px-4 py-6 sm:px-8 sm:py-9 [&>.k-notice]:mb-7"><AccountBanner />{children}</main>
      </div>
      <Toasts />
    </AuthGate>
  );
}

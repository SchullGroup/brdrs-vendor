import { BrandPanel, Wordmark } from "@/components/auth/brand-panel";

// The signed-out pages render on the server, so they keep instant-navigation validation
// (next.config.ts only validates segments that opt in).
export const instant = true;

// Signed-out pages: no sidebar or top bar, the BRDRS pitch on the left and the page on the right.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-white lg:p-4">
      <BrandPanel />
      <div className="flex min-w-0 flex-1 flex-col px-5 py-8 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-130 lg:hidden">
          <Wordmark tone="brand" />
        </div>
        <main className="mx-auto flex w-full max-w-130 flex-1 flex-col justify-center py-10">{children}</main>
        <footer className="mx-auto flex w-full max-w-130 flex-wrap justify-between gap-2 text-sm text-muted">
          <p>
            Need help?{" "}
            <a href="mailto:partners@brdrs.app" className="hover:text-ink hover:underline">
              partners@brdrs.app
            </a>
          </p>
          {/* MOCK: BRDRS hasn't given the privacy and terms URLs yet. */}
          <p>
            <a href="#" className="hover:text-ink hover:underline">
              Privacy
            </a>
            {" · "}
            <a href="#" className="hover:text-ink hover:underline">
              Terms
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}

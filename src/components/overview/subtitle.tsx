"use client";

import { useVendorStore } from "@/store/vendor-store";

export function OverviewSubtitle() {
  const { business, branch } = useVendorStore((s) => s.session);

  return (
    <p className="mt-3 text-[15px] text-muted">
      Today&apos;s work at {business} · {branch}
    </p>
  );
}

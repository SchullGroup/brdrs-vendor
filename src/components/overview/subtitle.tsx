"use client";

import { selectCurrentBranch, useVendorStore } from "@/store/vendor-store";

export function OverviewSubtitle() {
  const business = useVendorStore((s) => s.business.name);
  const branch = useVendorStore((s) => selectCurrentBranch(s)?.name);

  return (
    <p className="mt-3 text-[15px] text-muted">
      Today&apos;s work at {business} · {branch}
    </p>
  );
}

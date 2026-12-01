"use client";

import { useCurrentBranch, useMe } from "@/lib/api/me";

export function OverviewSubtitle() {
  const business = useMe().vendor.name;
  const branch = useCurrentBranch()?.name;

  return (
    <p className="mt-3 text-[15px] text-muted">
      Today&apos;s work at {business} · {branch}
    </p>
  );
}

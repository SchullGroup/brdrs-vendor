"use client";

import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatLongDate } from "@/lib/format";

/** "Mon 28 Dec 2026 at Hotel Marbella, Ikoyi" */
export function OverviewSubtitle() {
  const { vendor, today } = useMe();
  const branch = useCurrentBranch()?.name;
  // A business's first branch is often named after it.
  return `${formatLongDate(today)} at ${vendor.name}${branch && branch !== vendor.name ? `, ${branch}` : ""}`;
}

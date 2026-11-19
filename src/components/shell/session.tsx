"use client";

import { selectCurrentBranch, useVendorStore } from "@/store/vendor-store";

export function BusinessBadge() {
  const business = useVendorStore((s) => s.session.business);
  const branch = useVendorStore((s) => selectCurrentBranch(s)?.name);

  return (
    <div className="mt-8 rounded-md bg-subtle px-3 py-2.5">
      <p className="text-[15px] font-medium">{business}</p>
      <p className="mt-0.5 text-[13px] text-muted">{branch}</p>
    </div>
  );
}

export function UserBadge() {
  const user = useVendorStore((s) => s.session.user);

  return (
    <>
      <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
        {user.initials}
      </span>
      <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
    </>
  );
}

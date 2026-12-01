"use client";

import { useCan, useMe, type AccessArea, type AccessLevelCode } from "@/lib/api/me";

// What the backend calls the area: "Payments & reports", "Listing & availability".
function useAreaLabel(area: AccessArea) {
  return useMe().permissions.find((p) => p.area === area)?.label ?? area;
}

// A page the role can't see, opened by its URL. The nav and tabs leave it out.
export function Restricted({ area, children }: { area: AccessArea; children: React.ReactNode }) {
  const can = useCan();
  const label = useAreaLabel(area);
  if (can(area)) return children;
  return (
    <p role="status" className="rounded-lg border border-line bg-white p-6 text-[15px]">
      Your role doesn&apos;t include {label}. Ask the business owner if you need access.
    </p>
  );
}

// Disables every control inside when the role can't make the change: the API would refuse it.
// Links still work, so the vendor can move around.
export function Editable({
  area,
  min,
  children,
}: {
  area: AccessArea;
  min: AccessLevelCode;
  children: React.ReactNode;
}) {
  const can = useCan();
  return (
    <fieldset disabled={!can(area, min)} className="contents">
      {children}
    </fieldset>
  );
}

export function ViewOnlyNote({ area, min, className = "" }: { area: AccessArea; min: AccessLevelCode; className?: string }) {
  const can = useCan();
  const label = useAreaLabel(area);
  if (can(area, min)) return null;
  return (
    <p className={`rounded-md bg-subtle px-4 py-3 text-sm ${className}`}>
      View only: your role can&apos;t change {label}. Ask the business owner if something needs changing.
    </p>
  );
}

// A whole page the role can see but not change.
export function ViewOnly({ area, min, children }: { area: AccessArea; min: AccessLevelCode; children: React.ReactNode }) {
  return (
    <>
      <ViewOnlyNote area={area} min={min} className="mb-6" />
      <Editable area={area} min={min}>
        {children}
      </Editable>
    </>
  );
}

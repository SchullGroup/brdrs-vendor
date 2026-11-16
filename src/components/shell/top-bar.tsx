import { Suspense } from "react";
import { io } from "next/cache";
import { mockSession } from "@/lib/mock-session";
import { SectionTitle } from "./nav";

const dateParts = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Lagos",
});

// Request-time value, so it must stay out of the prerendered shell.
async function Today() {
  await io();
  const p = Object.fromEntries(
    dateParts.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

export function TopBar() {
  const { user } = mockSession;

  return (
    <header className="flex h-18 shrink-0 items-center justify-between border-b border-line bg-white px-8">
      <SectionTitle />

      <div className="flex items-center gap-5">
        <p className="text-sm text-muted">
          <Suspense>
            <Today />
          </Suspense>
        </p>

        <svg viewBox="0 0 24 24" className="size-5.5 text-muted" aria-label="Notifications">
          <path
            d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 3.5a2 2 0 0 0 4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>

        <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
          {user.initials}
        </span>
        <span className="text-sm font-medium">{user.name}</span>
        <svg viewBox="0 0 12 12" className="size-3 text-muted" aria-hidden>
          <path
            d="m2.5 4.5 3.5 3.5 3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      </div>
    </header>
  );
}

import Image from "next/image";
import { CreditCard, Users } from "lucide-react";

// Copied from BRDRS-Organizer (pages/auth/PartnerAuthLayout.tsx) so both partner sign-ins look the same.

export function Wordmark({ tone }: { tone: "white" | "brand" }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-white shadow-xs">
        <Image src="/logo.png" alt="" width={24} height={24} />
      </span>
      <span className={`text-2xl font-bold tracking-tight ${tone === "white" ? "text-white" : "text-brand"}`}>
        BRDRS
      </span>
    </div>
  );
}

const categories = [
  { label: "Hotels", dot: "bg-amber-400" },
  { label: "Restaurants", dot: "bg-orange-400" },
  { label: "Events", dot: "bg-emerald-400" },
  { label: "Group trips", dot: "bg-sky-400" },
];

// The BRDRS pitch on the left of the sign-in pages, wide screens only.
export function BrandPanel() {
  return (
    <aside className="hidden w-[44%] max-w-160 shrink-0 flex-col rounded-3xl bg-linear-to-b from-blue-500 via-indigo-500 to-violet-600 p-10 text-white lg:flex xl:p-12">
      <Wordmark tone="white" />

      <div className="mt-20">
        <p className="font-semibold text-white/80">Partner Hub</p>
        <p className="mt-3 text-4xl leading-tight font-bold tracking-tight text-balance xl:text-5xl">
          Sell, host and run trips on BRDRS.
        </p>
        <p className="mt-5 max-w-100 leading-relaxed text-white/85">
          One home for vendors and group trip admins across Detty World, Mash Up World and BRDRS World.
        </p>
      </div>

      <PreviewCards />

      <ul className="mt-auto flex flex-wrap gap-2 pt-10">
        {categories.map(({ label, dot }) => (
          <li key={label} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold">
            <span aria-hidden className={`size-2 rounded-full ${dot}`} />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-10 text-sm text-white/70">© 2026 BRDRS · Partners</p>
    </aside>
  );
}

// Bar heights for the payouts card, as a percentage of its chart.
const payoutBars = [30, 45, 38, 62, 50, 75, 100];
const avatarColors = ["bg-blue-500", "bg-amber-400", "bg-violet-500", "bg-pink-500"];

// Illustrations of the product, not live figures, so screen readers skip them.
function PreviewCards() {
  return (
    <div aria-hidden className="relative mt-12 h-105 text-ink">
      <div className="absolute top-0 left-0 w-[62%] max-w-75 rounded-2xl bg-white p-5 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
            <CreditCard className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm text-muted">Paid out this week</p>
            <p className="truncate text-xl font-bold">₦12,480,000</p>
          </div>
        </div>
        <div className="mt-3 flex h-14 items-end gap-2">
          {payoutBars.map((height, i) => (
            <span
              key={i}
              style={{ height: `${height}%` }}
              className={`flex-1 rounded-md ${i === payoutBars.length - 1 ? "bg-brand" : "bg-blue-100"}`}
            />
          ))}
        </div>
      </div>

      <div className="absolute top-40 right-0 w-[66%] max-w-80 rounded-2xl bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-brand">New booking</span>
          <span className="text-muted">now</span>
        </div>
        <p className="mt-1.5 truncate text-sm font-semibold">Eko Hotels &amp; Suites · Deluxe Twin</p>
        <p className="mt-1 truncate text-xs text-muted">Detty December Squad · 3 rooms · 10 nights</p>
        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex -space-x-1.5">
            {avatarColors.map((color) => (
              <span key={color} className={`size-5 rounded-full ring-2 ring-white ${color}`} />
            ))}
          </div>
          <span className="text-xs text-muted">+8 going</span>
        </div>
      </div>

      <div className="absolute top-75 left-0 w-[56%] max-w-68 rounded-2xl bg-white p-5 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-violet-50 p-2 text-violet-600">
            <Users className="size-5" />
          </span>
          <div>
            <p className="text-sm text-muted">Group trips live</p>
            <p className="text-xl font-bold">1,236</p>
            <p className="mt-0.5 text-xs text-success">+18% this month</p>
          </div>
        </div>
      </div>
    </div>
  );
}

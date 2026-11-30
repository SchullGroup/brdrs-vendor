"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import { useCan, useCurrentBranch } from "@/lib/api/me";
import { useMenuItems, type Offering, type OfferingStatus } from "@/lib/api/offerings";
import { formatDays, formatMoney } from "@/lib/format";
import { roomTypeExamples, tourPackageExamples, weekdays, type Weekday } from "@/store/vendor-store";
import { SetupTabs } from "./setup-tabs";

const cell = "md:px-4 md:py-3.5";
const headCell = "px-4 py-3 font-normal";
// Below md each row renders as a stacked card; from md it's a normal table.
const rowClass =
  "grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";

const statusLabel: Record<OfferingStatus, string> = { ACTIVE: "Active", DRAFT: "Draft", ARCHIVED: "Archived" };

// "40 portions / day", "32 guests / slot", or "Sat–Sun · 32 guests / slot" if not served every day.
function availability(item: Offering) {
  const days = item.availableDays.map((d) => d.toLowerCase() as Weekday);
  const limit =
    item.capacity === null ? null : item.priceUnit === "PER_GUEST" ? `${item.capacity} guests / slot` : `${item.capacity} portions / day`;
  const served = days.length === weekdays.length || days.length === 0 ? null : formatDays(days);
  return [served, limit].filter(Boolean).join(" · ") || "—";
}

export function Products() {
  const branch = useCurrentBranch();
  const items = useMenuItems(branch?.id);
  const can = useCan();

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Products &amp; Pricing</h1>
        {can("LISTING", "EDIT") && (
          <Link
            href="/listing/products/new"
            className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            <Plus className="size-4" aria-hidden />
            Add offering
          </Link>
        )}
      </div>

      <div className="mt-6">
        <SetupTabs
          label="Vendor setup"
          tabs={[
            { label: "Restaurant · Menu", href: "#restaurant-menu" },
            { label: "Hotel · Room rates", href: "#hotel-room-rates" },
            { label: "Tour · Packages", href: "#tour-packages" },
          ]}
        />
      </div>

      <section id="restaurant-menu" className="mt-6 scroll-mt-6 rounded-lg border border-line bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">Restaurant menu</h2>
          {branch && <p className="text-[15px] font-medium text-brand">NGN · {branch.name}</p>}
        </div>

        {items.isError ? (
          <div role="alert" className="mt-5 rounded-md border border-line p-4">
            <p className="text-[15px]">{errorMessage(items.error, "We couldn't load your menu.")}</p>
            <button
              type="button"
              onClick={() => items.refetch()}
              className="mt-4 rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle"
            >
              Try again
            </button>
          </div>
        ) : !items.data ? (
          <p role="status" className="mt-5 text-[15px] text-muted">
            Loading your menu…
          </p>
        ) : items.data.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
            No offerings yet. Add your first dish or set menu.
          </p>
        ) : (
          <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
            <table className="w-full text-left text-[15px]">
              <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
                <tr>
                  <th className={headCell}>Offering</th>
                  <th className={headCell}>Category</th>
                  <th className={headCell}>Price</th>
                  <th className={headCell}>Availability</th>
                  <th className={headCell}>Status</th>
                  <th className={headCell}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="flex flex-col gap-3 md:table-row-group">
                {items.data.map((item) => (
                  <tr key={item.id} className={rowClass}>
                    <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{item.name}</td>
                    <td className={`text-muted md:text-ink ${cell}`}>{item.category ?? "—"}</td>
                    <td className={`text-right md:text-left ${cell}`}>{formatMoney(item.price, item.currency)}</td>
                    <td className={`col-span-2 ${cell}`}>{availability(item)}</td>
                    <td className={`text-sm ${item.status === "ACTIVE" ? "text-success" : "text-muted"} ${cell}`}>
                      {statusLabel[item.status]}
                    </td>
                    <td className={`text-right md:text-left ${cell}`}>
                      <Link href={`/listing/products/edit?id=${item.id}`} className="hover:text-brand">
                        Edit<span className="sr-only"> {item.name}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-5 text-sm text-muted">Set menus are priced per guest. Individual dishes are priced per portion.</p>
      </section>

      {/* Static examples of the other vendor setups (spec, Decisions). */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
        <ExamplePanel
          id="hotel-room-rates"
          title="Hotel room rates"
          description="For hotel listings, manage room types instead of dishes."
          headings={["Room type", "Nightly rate", "Inventory"]}
          rows={roomTypeExamples.map((r) => [r.name, formatMoney(r.nightlyRate), `${r.rooms} rooms · ${r.adults} adults`])}
          action="Switch to hotel setup"
        />
        <ExamplePanel
          id="tour-packages"
          title="Tour packages"
          description="For tour listings, manage departure slots and guest capacity."
          headings={["Package", "Per-person price", "Capacity"]}
          rows={tourPackageExamples.map((t) => [t.name, formatMoney(t.pricePerGuest), `${t.guestsPerSlot} / departure`])}
          action="Switch to tour setup"
        />
      </div>
    </>
  );
}

function ExamplePanel({
  id,
  title,
  description,
  headings,
  rows,
  action,
}: {
  id: string;
  title: string;
  description: string;
  headings: string[];
  rows: string[][];
  action: string;
}) {
  return (
    <section id={id} className="min-w-0 scroll-mt-6 rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-3 text-[15px] text-muted">{description}</p>

      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              {headings.map((h) => (
                <th key={h} className={headCell}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {rows.map(([name, price, capacity]) => (
              <tr key={name} className={rowClass}>
                <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{name}</td>
                <td className={cell}>{price}</td>
                <td className={`text-right md:text-left ${cell}`}>{capacity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Disabled: BRDRS has no hotel or tour vendor types yet. */}
      <button
        type="button"
        disabled
        className="mt-5 rounded-md border border-line px-4 py-2.5 text-[15px] font-medium disabled:cursor-not-allowed disabled:text-muted"
      >
        {action}
      </button>
    </section>
  );
}

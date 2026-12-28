"use client";

// Not shown: /listing/products sends people to /listings, which still runs on samples. This holds the working
// calls. TODO(backend): use them there, then delete this file.

import Link from "next/link";
import { Plus } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import { useCan, useCurrentBranch, useMe } from "@/lib/api/me";
import { offeringKindFor, useOfferings, type Offering, type OfferingKind, type OfferingStatus } from "@/lib/api/offerings";
import { formatDays, formatMoney } from "@/lib/format";
import { weekdays, type Weekday } from "@/store/vendor-store";

const cell = "md:px-4 md:py-3.5";
const headCell = "px-4 py-3 font-normal";
// Below md each row renders as a stacked card; from md it's a normal table.
const rowClass =
  "grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";

const statusLabel: Record<OfferingStatus, string> = { ACTIVE: "Active", DRAFT: "Draft", ARCHIVED: "Archived" };

// "Sat–Sun", or null when it runs every day (or no days are set).
function servedDays(item: Offering) {
  const days = item.availableDays.map((d) => d.toLowerCase() as Weekday);
  return days.length === weekdays.length || days.length === 0 ? null : formatDays(days);
}

// "40 portions / day", "32 guests / slot", or "Sat–Sun · 32 guests / slot" if not served every day.
function menuAvailability(item: Offering) {
  const limit =
    item.capacity === null ? null : item.priceUnit === "PER_GUEST" ? `${item.capacity} guests / slot` : `${item.capacity} portions / day`;
  return [servedDays(item), limit].filter(Boolean).join(" · ") || "—";
}

const plural = (n: number | null | undefined, one: string, many: string) => (n == null ? "—" : `${n} ${n === 1 ? one : many}`);

// What each kind's table shows: the name, a second column, the price and a summary.
const setups: Record<
  OfferingKind,
  {
    title: string;
    headings: [string, string, string, string];
    empty: string;
    footnote: string;
    cells: (item: Offering) => [string, string, string];
  }
> = {
  MENU_ITEM: {
    title: "Restaurant menu",
    headings: ["Offering", "Category", "Price", "Availability"],
    empty: "No offerings yet. Add your first dish or set menu.",
    footnote: "Set menus are priced per guest. Individual dishes are priced per portion.",
    cells: (item) => [item.category ?? "—", formatMoney(item.price, item.currency), menuAvailability(item)],
  },
  ROOM_TYPE: {
    title: "Room types",
    headings: ["Room type", "Rooms", "Nightly rate", "Occupancy"],
    empty: "No room types yet. Add your first room type.",
    footnote: "Rooms are priced per night. Rooms available can also be changed on Availability.",
    cells: (item) => [
      plural(item.capacity, "room", "rooms"),
      formatMoney(item.price, item.currency),
      [plural(item.maxGuests, "guest", "guests"), item.details.bedType].filter(Boolean).join(" · "),
    ],
  },
  TOUR_PACKAGE: {
    title: "Tour packages",
    headings: ["Package", "Duration", "Per-person price", "Departures"],
    empty: "No tour packages yet. Add your first tour.",
    footnote: "Tours are priced per person. Departure times and guests per departure can also be changed on Availability.",
    cells: (item) => [
      plural(item.details.durationHours, "hour", "hours"),
      formatMoney(item.price, item.currency),
      [
        servedDays(item),
        item.details.departureTimes?.length ? item.details.departureTimes.join(" · ") : "No departure times",
        item.capacity == null ? null : `${item.capacity} guests each`,
      ]
        .filter(Boolean)
        .join(" · "),
    ],
  },
};

export function Products() {
  const kind = offeringKindFor[useMe().vendor.type];
  const setup = setups[kind];
  const branch = useCurrentBranch();
  const items = useOfferings(kind, branch?.id);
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

      <section className="mt-6 rounded-lg border border-line bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">{setup.title}</h2>
          {branch && <p className="text-[15px] font-medium text-brand">NGN · {branch.name}</p>}
        </div>

        {items.isError ? (
          <div role="alert" className="mt-5 rounded-md border border-line p-4">
            <p className="text-[15px]">{errorMessage(items.error, "We couldn't load your offerings.")}</p>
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
            Loading your offerings…
          </p>
        ) : items.data.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">{setup.empty}</p>
        ) : (
          <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
            <table className="w-full text-left text-[15px]">
              <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
                <tr>
                  {setup.headings.map((h) => (
                    <th key={h} className={headCell}>
                      {h}
                    </th>
                  ))}
                  <th className={headCell}>Status</th>
                  <th className={headCell}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="flex flex-col gap-3 md:table-row-group">
                {items.data.map((item) => {
                  const [second, price, summary] = setup.cells(item);
                  return (
                    <tr key={item.id} className={rowClass}>
                      <td className={`col-span-2 font-medium md:font-normal ${cell}`}>{item.name}</td>
                      <td className={`text-muted md:text-ink ${cell}`}>{second}</td>
                      <td className={`text-right md:text-left ${cell}`}>{price}</td>
                      <td className={`col-span-2 ${cell}`}>{summary}</td>
                      <td className={`text-sm ${item.status === "ACTIVE" ? "text-success" : "text-muted"} ${cell}`}>
                        {statusLabel[item.status]}
                      </td>
                      <td className={`text-right md:text-left ${cell}`}>
                        <Link href={`/listing/products/edit?id=${item.id}`} className="hover:text-brand">
                          Edit<span className="sr-only"> {item.name}</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-5 text-sm text-muted">{setup.footnote}</p>
      </section>
    </>
  );
}

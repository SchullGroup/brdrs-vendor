"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CircleAlert, ImageIcon, Info } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import { amenityLabel, discoveryTagLabel } from "@/lib/labels";
import { averageRating } from "@/lib/reviews";
import {
  lagosDate,
  pricedPerGuest,
  selectCurrentBranch,
  useVendorStore,
  verificationStatus,
  weekdays,
  type Branch,
  type BranchPhoto,
  type OpeningHours,
} from "@/store/vendor-store";
import { Field, Select } from "./form-controls";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50";

const noSubscription = () => () => {};

// The page is prerendered, so "today" is read in the browser, not at build time (spec, Decisions).
function useToday() {
  return useSyncExternalStore(noSubscription, () => lagosDate(0), () => null);
}

// "2026-10-09" → "fri"
const weekdayOf = (iso: string) => weekdays[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Every 30 minutes from opening until an hour before closing.
function slots({ opensAt, closesAt }: OpeningHours) {
  const times: string[] = [];
  for (let m = toMinutes(opensAt); m <= toMinutes(closesAt) - 60; m += 30) times.push(toTime(m));
  return times;
}

export function Preview() {
  const branch = useVendorStore(selectCurrentBranch);
  const branches = useVendorStore((s) => s.branches);
  const documents = useVendorStore((s) => s.documents);
  const [message, setMessage] = useState<string | null>(null);
  // Next keeps this page alive while hidden after navigating away (docs: guides/preserving-ui-state),
  // so a message from before would be stale on return.
  useLayoutEffect(() => () => setMessage(null), []);

  if (!branch) return null;

  const verified = (b: Branch) => verificationStatus(documents.filter((d) => d.branchId === b.id)) === "approved";
  const unverified = branches.filter((b) => b.id !== branch.id && !verified(b));

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Listing Preview</h1>
        {/* Static buttons: nothing in the store changes (spec, Decisions). */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* Under the buttons on phones, beside them from sm. */}
          <p role="status" className="order-last w-full text-sm text-success sm:order-first sm:w-auto">
            {message}
          </p>
          <button type="button" className={buttonClass} onClick={() => setMessage("Draft saved")}>
            Save draft
          </button>
          <button
            type="button"
            className={primaryClass}
            disabled={!verified(branch)}
            onClick={() => setMessage("Changes published")}
          >
            Publish changes
          </button>
        </div>
      </div>

      {verified(branch) ? (
        <p className="mt-6 flex gap-3 rounded-md bg-brand-soft px-4 py-3.5 text-[15px]">
          <Info className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          {branch.name} is verified. These saved changes are ready to publish.
        </p>
      ) : (
        <p className="mt-6 flex gap-3 rounded-md bg-warning-soft px-4 py-3.5 text-[15px]">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          {branch.name} isn&apos;t verified yet. You can publish once BRDRS approves its documents.
        </p>
      )}

      <CustomerView branch={branch} />

      {unverified.length > 0 && (
        <div className="mt-6 flex flex-col gap-1 text-sm text-muted">
          {unverified.map((b) => (
            <p key={b.id}>
              {b.name} is unverified and cannot be published. Its draft is managed in{" "}
              <Link href="/listing/locations" className="text-brand hover:underline">
                Locations
              </Link>
              .
            </p>
          ))}
        </div>
      )}
    </>
  );
}

function CustomerView({ branch }: { branch: Branch }) {
  const business = useVendorStore((s) => s.business);
  const photos = useVendorStore((s) => s.photos);
  const menuItems = useVendorStore((s) => s.menuItems);
  const allReviews = useVendorStore((s) => s.reviews);
  const { freeCancellationHours } = useVendorStore((s) => s.bookingPolicy);
  const today = useToday();

  const images = photos.filter((p) => p.branchId === branch.id && p.kind === "image").slice(0, 3);
  const highlights = menuItems.filter((m) => m.branchId === branch.id && m.status === "active").slice(0, 3);
  const features = [...branch.tags.map((t) => discoveryTagLabel[t]), ...branch.amenities.map((a) => amenityLabel[a])];
  const todayHours = today && branch.hours[weekdayOf(today)];
  const reviews = allReviews.filter((r) => r.branchId === branch.id);
  const rating = reviews.length > 0 && { average: averageRating(reviews), count: reviews.length };

  return (
    <section aria-label="Customer view" className="mt-6 rounded-lg border border-line bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xl font-bold text-brand">BRDRS</p>
        {/* Decorative: the customer site's nav. */}
        <p className="hidden gap-5 text-sm text-muted sm:flex">
          <span>Explore {branch.address.city}</span>
          <span>Saved</span>
          <span>My trips</span>
        </p>
      </div>

      {images.length > 0 && (
        <div
          className={`mt-5 grid gap-3 ${images.length > 1 ? "grid-cols-2 sm:h-56 sm:grid-cols-[3fr_1fr] sm:grid-rows-2" : ""}`}
        >
          {images.map((photo, i) => (
            <PreviewPhoto
              key={photo.id}
              photo={photo}
              className={
                i === 0
                  ? "col-span-2 aspect-[2/1] sm:col-span-1 sm:row-span-2 sm:aspect-auto"
                  : `aspect-[3/2] sm:aspect-auto ${images.length === 2 ? "sm:row-span-2" : ""}`
              }
            />
          ))}
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <h2 className="text-[28px] leading-tight font-semibold">{business.name}</h2>
          <p className="mt-3 text-[15px] text-muted">
            {business.category} · {branch.address.city}
            {rating && (
              <>
                {" · "}
                <span aria-hidden>★</span>
                <span className="sr-only">Rated</span> {rating.average.toFixed(1)} ({rating.count}{" "}
                {rating.count === 1 ? "review" : "reviews"})
              </>
            )}
          </p>
          <p className="mt-4 text-[15px]">{business.description}</p>
          {features.length > 0 && <p className="mt-4 text-sm">{features.join(" · ")}</p>}

          <div className="mt-5 grid gap-6 border-t border-line pt-5 sm:grid-cols-2">
            {highlights.length > 0 && (
              <div>
                <h3 className="font-semibold">Menu highlights</h3>
                <ul className="mt-3 flex flex-col gap-2.5 text-[15px]">
                  {highlights.map((m) => (
                    <li key={m.id}>
                      {m.name}: {formatMoney(m.price)}
                      {pricedPerGuest(m.category) && " / guest"}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="font-semibold">Visit us</h3>
              <ul className="mt-3 flex flex-col gap-2.5 text-sm">
                <li>{[branch.address.street, branch.address.city].filter(Boolean).join(", ")}</li>
                {today && (
                  <li>Today · {todayHours ? `${todayHours.opensAt}–${todayHours.closesAt}` : "Closed"}</li>
                )}
                <li className="text-muted">
                  Free cancellation up to {freeCancellationHours} hours before arrival.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <ReserveTable branch={branch} today={today} />
      </div>
    </section>
  );
}

function PreviewPhoto({ photo, className }: { photo: BranchPhoto; className: string }) {
  const box = `w-full rounded-md sm:h-full ${className}`;
  if (!photo.fileUrl) {
    // Seeded photos have no file (spec, Decisions).
    return (
      <div role="img" aria-label={photo.caption} className={`${box} grid place-items-center bg-subtle text-muted`}>
        <ImageIcon className="size-8" aria-hidden />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- object URLs can't go through next/image
  return <img src={photo.fileUrl} alt={photo.caption} className={`${box} object-cover`} />;
}

function ReserveTable({ branch, today }: { branch: Branch; today: string | null }) {
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [pickedTime, setPickedTime] = useState<string | null>(null);
  const [guests, setGuests] = useState(2);
  const [checked, setChecked] = useState(false);

  // The next 14 days the branch is open, from today.
  const dates = today
    ? Array.from({ length: 14 }, (_, i) => lagosDate(i)).filter((d) => branch.hours[weekdayOf(d)])
    : [];
  const date = pickedDate && dates.includes(pickedDate) ? pickedDate : dates[0];
  const hours = date ? branch.hours[weekdayOf(date)] : null;
  const times = hours ? slots(hours) : [];
  // The picked time survives a date change while that slot exists.
  const time = pickedTime && times.includes(pickedTime) ? pickedTime : times.includes("19:30") ? "19:30" : times[0];

  return (
    // Capped while it's stacked under the details, so the fields don't stretch.
    <div className="max-w-md rounded-lg border border-line p-6 xl:max-w-none">
      <h3 className="text-lg font-semibold">Reserve a table</h3>
      {/* Empty until the browser knows today. */}
      {today && dates.length === 0 && <p className="mt-4 text-sm text-muted">No open days in the next two weeks.</p>}
      {date && (
        <div className="mt-5 flex flex-col gap-4">
          <Field id="reserve-date" label="Date">
            <Select id="reserve-date" value={date} onChange={(e) => setPickedDate(e.target.value)}>
              {dates.map((d) => (
                <option key={d} value={d}>
                  {formatDate(d)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="reserve-time" label="Time">
              <Select id="reserve-time" value={time} onChange={(e) => setPickedTime(e.target.value)}>
                {times.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            {/* Parties of 10 or more are group bookings (screen 15). */}
            <Field id="reserve-guests" label="Guests">
              <Select id="reserve-guests" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
                {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </Select>
            </Field>
          </div>
          <button type="button" className={`${primaryClass} self-start`} onClick={() => setChecked(true)}>
            Check availability
          </button>
        </div>
      )}
      <div className="mt-4 text-sm">
        <p role="status">{checked && "This is a preview, so availability isn't checked."}</p>
        <p className="text-muted">Customer preview — no booking is created.</p>
      </div>
    </div>
  );
}

"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { CircleAlert, Info } from "lucide-react";
import { useAvailabilityCheck } from "@/lib/api/availability";
import { useBranches, usePublishBranch, type Branch } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import { usePreview, type Preview as PreviewData } from "@/lib/api/listing";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDate } from "@/lib/format";
import { Editable, ViewOnlyNote } from "@/components/shell/access";
import { weekdays, type Branch as WeekHours, type OpeningHours } from "@/store/vendor-store";
import { Field, Select } from "./form-controls";
import { toWeekHours } from "./hours-editor";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50";

// "2026-10-09" + 3 → "2026-10-12"
function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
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
  const branchId = useCurrentBranch()?.id;
  const preview = usePreview(branchId);
  const publish = usePublishBranch();
  const [message, setMessage] = useState<string | null>(null);
  // Next keeps this page alive while hidden after navigating away (docs: guides/preserving-ui-state),
  // so a message from before would be stale on return.
  useLayoutEffect(() => () => setMessage(null), []);

  const data = preview.data;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Listing Preview</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* Under the buttons on phones, beside them from sm. */}
          <p role="status" className="order-last w-full text-sm text-success sm:order-first sm:w-auto">
            {message}
          </p>
          <Editable area="LISTING" min="EDIT">
            {/* MOCK: every Listing tab already saves as it goes, so there's no draft to save. */}
            <button type="button" className={buttonClass} disabled={!data} onClick={() => setMessage("Draft saved")}>
              Save draft
            </button>
            <button
              type="button"
              className={primaryClass}
              disabled={!data?.publish.canPublish || publish.isPending}
              onClick={() => {
                if (!data) return;
                setMessage(null);
                publish.mutate(data.branch.id, { onSuccess: () => setMessage("Changes published") });
              }}
            >
              {publish.isPending ? "Publishing…" : "Publish changes"}
            </button>
          </Editable>
        </div>
      </div>
      <ViewOnlyNote area="LISTING" min="EDIT" className="mt-4" />

      {publish.error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {errorMessage(publish.error, "We couldn't publish your listing. Try again.")}
        </p>
      )}

      {preview.isError ? (
        <div role="alert" className="mt-6 rounded-lg border border-line bg-white p-6">
          <p className="text-[15px]">{errorMessage(preview.error, "We couldn't load the preview.")}</p>
          <button type="button" onClick={() => preview.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading the preview…
        </p>
      ) : (
        <>
          <Banner data={data} />
          <CustomerView data={data} />

          {data.otherBranchNotes.length > 0 && (
            <div className="mt-6 flex flex-col gap-1 text-sm text-muted">
              {data.otherBranchNotes.map((note) => (
                <p key={note}>
                  {/* "… Its draft is managed in Locations." links "Locations". */}
                  {note.endsWith("Locations.") ? (
                    <>
                      {note.slice(0, -"Locations.".length)}
                      <Link href="/listing/locations" className="text-brand hover:underline">
                        Locations
                      </Link>
                      .
                    </>
                  ) : (
                    note
                  )}
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

// BRDRS's banner, plus what still stops the branch from being published.
function Banner({ data }: { data: PreviewData }) {
  const { banner, publish } = data;
  const warning = banner.tone === "warning" || !publish.canPublish;
  const Icon = warning ? CircleAlert : Info;
  return (
    <div className={`mt-6 flex gap-3 rounded-md px-4 py-3.5 text-[15px] ${warning ? "bg-warning-soft" : "bg-brand-soft"}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 ${warning ? "text-warning" : "text-brand"}`} aria-hidden />
      <div>
        <p>{banner.message}</p>
        {publish.blockers.length > 0 && (
          <>
            <p className="mt-2">Before you can publish:</p>
            <ul className="mt-1 list-disc pl-5">
              {publish.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function CustomerView({ data }: { data: PreviewData }) {
  const { listing } = data;
  const branches = useBranches();
  const branch = branches.data?.find((b) => b.id === data.branch.id);
  const images = listing.photos.filter((p) => p.type === "PHOTO");
  const { average, reviewCount } = listing.rating;

  return (
    <section aria-label="Customer view" className="mt-6 rounded-lg border border-line bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xl font-bold text-brand">BRDRS</p>
        {/* Decorative: the customer site's nav. */}
        <p className="hidden gap-5 text-sm text-muted sm:flex">
          {listing.area && <span>Explore {listing.area}</span>}
          <span>Saved</span>
          <span>My trips</span>
        </p>
      </div>

      {images.length > 0 && (
        <div
          className={`mt-5 grid gap-3 ${images.length > 1 ? "grid-cols-2 sm:h-56 sm:grid-cols-[3fr_1fr] sm:grid-rows-2" : ""}`}
        >
          {images.map((photo, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on the upload service's bucket
            <img
              key={photo.id}
              src={photo.url}
              alt=""
              className={`w-full rounded-md object-cover sm:h-full ${
                i === 0
                  ? "col-span-2 aspect-[2/1] sm:col-span-1 sm:row-span-2 sm:aspect-auto"
                  : `aspect-[3/2] sm:aspect-auto ${images.length === 2 ? "sm:row-span-2" : ""}`
              }`}
            />
          ))}
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <h2 className="text-[28px] leading-tight font-semibold">{listing.name}</h2>
          <p className="mt-3 text-[15px] text-muted">
            {[listing.category, listing.area].filter(Boolean).join(" · ")}
            {average !== null && (
              <>
                {" · "}
                <span aria-hidden>★</span>
                <span className="sr-only">Rated</span> {average.toFixed(1)} ({reviewCount}{" "}
                {reviewCount === 1 ? "review" : "reviews"})
              </>
            )}
          </p>
          {listing.description && <p className="mt-4 text-[15px]">{listing.description}</p>}
          {listing.tags.length > 0 && <p className="mt-4 text-sm">{listing.tags.join(" · ")}</p>}

          <div className="mt-5 grid gap-6 border-t border-line pt-5 sm:grid-cols-2">
            {listing.highlights.length > 0 && (
              <div>
                <h3 className="font-semibold">Menu highlights</h3>
                <ul className="mt-3 flex flex-col gap-2.5 text-[15px]">
                  {listing.highlights.map((h) => (
                    <li key={h.id}>{h.label}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="font-semibold">Visit us</h3>
              <ul className="mt-3 flex flex-col gap-2.5 text-sm">
                {listing.visit.address && <li>{listing.visit.address}</li>}
                <li>{listing.visit.today}</li>
                {listing.visit.cancellationPolicy && <li className="text-muted">{listing.visit.cancellationPolicy}</li>}
              </ul>
            </div>
          </div>
        </div>

        {branch && <ReserveTable branch={branch} />}
      </div>
    </section>
  );
}

function ReserveTable({ branch }: { branch: Branch }) {
  const { today } = useMe(); // in the vendor's time zone
  const hoursByDay: WeekHours["hours"] = toWeekHours(branch.openingHours);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [pickedTime, setPickedTime] = useState<string | null>(null);
  const [guests, setGuests] = useState(2);
  const [checking, setChecking] = useState<{ branchId: string; date: string; time: string; guests: number } | null>(null);
  const check = useAvailabilityCheck(checking);

  // The next 14 days the branch is open, from today.
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i)).filter((d) => hoursByDay[weekdayOf(d)]);
  const date = pickedDate && dates.includes(pickedDate) ? pickedDate : dates[0];
  const hours = date ? hoursByDay[weekdayOf(date)] : null;
  const times = hours ? slots(hours) : [];
  // The picked time survives a date change while that slot exists.
  const time = pickedTime && times.includes(pickedTime) ? pickedTime : times.includes("19:30") ? "19:30" : times[0];

  // A changed field makes the last answer stale.
  const pick = (update: () => void) => {
    update();
    setChecking(null);
  };

  return (
    // Capped while it's stacked under the details, so the fields don't stretch.
    <div className="max-w-md rounded-lg border border-line p-6 xl:max-w-none">
      <h3 className="text-lg font-semibold">Reserve a table</h3>
      {dates.length === 0 && <p className="mt-4 text-sm text-muted">No open days in the next two weeks.</p>}
      {date && (
        <div className="mt-5 flex flex-col gap-4">
          <Field id="reserve-date" label="Date">
            <Select id="reserve-date" value={date} onChange={(e) => pick(() => setPickedDate(e.target.value))}>
              {dates.map((d) => (
                <option key={d} value={d}>
                  {formatDate(d)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="reserve-time" label="Time">
              <Select id="reserve-time" value={time} onChange={(e) => pick(() => setPickedTime(e.target.value))}>
                {times.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            {/* Parties of 10 or more are group bookings (screen 15). */}
            <Field id="reserve-guests" label="Guests">
              <Select id="reserve-guests" value={guests} onChange={(e) => pick(() => setGuests(Number(e.target.value)))}>
                {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </Select>
            </Field>
          </div>
          <button
            type="button"
            disabled={!time || check.isFetching}
            className={`${primaryClass} self-start`}
            onClick={() => time && setChecking({ branchId: branch.id, date, time, guests })}
          >
            {check.isFetching ? "Checking…" : "Check availability"}
          </button>
        </div>
      )}
      <div className="mt-4 text-sm">
        <p role="status">
          {check.data && (
            <>
              <span className={`font-medium ${check.data.available ? "text-success" : "text-warning"}`}>
                {check.data.headline}
              </span>
              . {check.data.message}
            </>
          )}
        </p>
        {check.error && (
          <p role="alert" className="text-red-600">
            {errorMessage(check.error, "We couldn't check availability. Try again.")}
          </p>
        )}
        <p className="text-muted">Customer preview — no booking is created.</p>
      </div>
    </div>
  );
}

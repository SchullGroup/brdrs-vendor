"use client";

import { useState } from "react";
import { Failed, Loaded, Split } from "@/components/parts";
import { KitLink } from "@/kit/link";
import { Btn, Card, Notice, Page } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useAvailabilityCheck } from "@/lib/api/availability";
import { useBranches, usePublishBranch, type Branch } from "@/lib/api/branches";
import { usePreview, type Preview as PreviewData } from "@/lib/api/listing";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { formatDate } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { Editable, ViewOnlyNote } from "@/components/shell/access";
import { weekdays, type Branch as WeekHours, type OpeningHours } from "@/store/vendor-store";
import { Field, Select } from "./form-controls";
import { toWeekHours } from "./hours-editor";
import { tooSoon } from "@/lib/tooSoon";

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

// Every 30 minutes from opening until an hour before closing, or until midnight when it closes the next morning.
function slots({ opensAt, closesAt }: OpeningHours) {
  const times: string[] = [];
  const last = closesAt < opensAt ? toMinutes("23:30") : toMinutes(closesAt) - 60;
  for (let m = toMinutes(opensAt); m <= last; m += 30) times.push(toTime(m));
  return times;
}

export function Preview() {
  const branchId = useCurrentBranch()?.id;
  const preview = usePreview(branchId);
  const publish = usePublishBranch();
  const data = preview.data;
  const out = LIVE && data?.branch.status === "LIVE"; // nothing left to publish

  return (
    <Page
      title="Preview"
      // Connected, a saved change is out at once: publishing only puts a place on the business's page.
      intro={LIVE ? "How your business looks to guests. Your name, logo and photos change as soon as you save them. Publish a place to show it on your page." : "How guests see your business. Changes to your details, photos and facilities show here first, and go live when you publish."}
      // The design's Save draft is left out: every tab saves as it goes, so there's no draft to save.
      actions={
        !out && <Editable area="LISTING" min="EDIT">
          <Btn disabled={!data?.publish.canPublish} busy={publish.isPending} onClick={() => data && !tooSoon() && publish.mutate(data.branch.id, { onSuccess: () => toast(LIVE ? `${data.branch.name} is on your page` : "Your changes are live") })}>
            {LIVE ? "Publish this place" : "Publish changes"}
          </Btn>
        </Editable>
      }
    >
      <ViewOnlyNote area="LISTING" min="EDIT" />
      <Failed error={publish.error} fallback="We couldn’t publish your changes. Try again." />
      <Loaded query={preview} what="the preview">
        {(d) => (
          <>
            <Banner data={d} out={out} />
            <GuestView data={d} />
            {d.otherBranchNotes.map((note) => (
              <p key={note} className="text-[15px] text-(--soft)">
                {/* "… Its draft is managed in Locations." links "Locations". */}
                {note.endsWith("Locations.") ? <>{note.slice(0, -"Locations.".length)}<KitLink to="/listing/locations" className="k-link">Locations</KitLink>.</> : note}
              </p>
            ))}
          </>
        )}
      </Loaded>
    </Page>
  );
}

// BRDRS's banner, plus what still stops the branch from being published. One that's already live has nothing to publish.
function Banner({ data: { banner, publish }, out }: { data: PreviewData; out: boolean }) {
  const blockers = out ? [] : publish.blockers;
  return (
    <Notice tone={banner.tone === "warning" || (!out && !publish.canPublish) ? "warn" : "info"} title={banner.message}>
      {blockers.length > 0 && (
        <>
          Before you can publish:
          {blockers.map((b) => <span key={b} className="mt-1 block">{b}</span>)}
        </>
      )}
    </Notice>
  );
}

const highlightsTitle = { HOTEL: "Rooms", RESTAURANT: "From the menu", TOUR: "Trips", SHOP: "In the shop", TRANSPORT: "Rides", EVENTS: "Tickets" };

function GuestView({ data }: { data: PreviewData }) {
  const { listing } = data;
  const branches = useBranches();
  const branch = branches.data?.find((b) => b.id === data.branch.id);
  const images = listing.photos.filter((p) => p.type === "PHOTO").slice(0, 3);
  const { average, reviewCount } = listing.rating;

  return (
    <section aria-label="What guests see">
      {images.length > 0 && (
        <div className={`mb-8 grid gap-2.5 overflow-hidden rounded-(--r-lg) ${images.length > 1 ? "grid-cols-2 sm:h-90 sm:grid-cols-[2fr_1fr] sm:grid-rows-2" : ""}`}>
          {images.map((photo, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on the upload service's bucket
            <img
              key={photo.id}
              src={photo.url}
              alt=""
              className={`size-full object-cover ${i === 0 ? "col-span-2 aspect-[2/1] sm:col-span-1 sm:row-span-2 sm:aspect-auto" : `aspect-[3/2] sm:aspect-auto ${images.length === 2 ? "col-span-2 sm:col-span-1 sm:row-span-2" : ""}`}`}
            />
          ))}
        </div>
      )}
      <Split
        aside={
          <>
            <Card title="Find us">
              <div className="grid gap-2 leading-relaxed">
                {listing.visit.address && <p className="font-semibold">{listing.visit.address}</p>}
                <p>{listing.visit.today}</p>
                {listing.visit.cancellationPolicy && <p className="text-[15px] text-(--soft)">{listing.visit.cancellationPolicy}</p>}
              </div>
            </Card>
            {/* The check answers in tables and times, so only a restaurant can use it. */}
            {listing.type === "RESTAURANT" && branch && <TryATable branch={branch} />}
          </>
        }
      >
        <div>
          <h2 className="text-[clamp(32px,4.6vw,52px)] leading-none font-extrabold tracking-[-0.045em]">{listing.name}</h2>
          <p className="mt-3 text-(--soft)">
            {[listing.category, listing.area].filter(Boolean).join(", ")}
            {average !== null && <span className="ml-4 whitespace-nowrap"><b className="text-(--text)">{average.toFixed(1)}</b> from {reviewCount} {reviewCount === 1 ? "review" : "reviews"}</span>}
          </p>
          {listing.description ? <p className="mt-5 max-w-[60ch] text-[17px] leading-relaxed">{listing.description}</p> : <p className="mt-5 text-(--soft)">No description yet. <KitLink to="/listing" className="k-link">Add one</KitLink></p>}
          {listing.tags.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {listing.tags.map((tag) => <li key={tag} className="rounded-full bg-(--raise) px-3.5 py-1.5 text-[15px]">{tag}</li>)}
            </ul>
          )}
        </div>
        {listing.highlights.length > 0 && (
          <div>
            <h3 className="k-h2">{highlightsTitle[listing.type]}</h3>
            <ul className="mt-2 divide-y divide-(--line)">
              {listing.highlights.map((h) => {
                // "Classic room: from NGN 247,500 a night": the price sits at the end of the row.
                const [name, price] = h.label.split(/: (?=[^:]*$)/);
                return <li key={h.id} className="flex items-baseline justify-between gap-4 py-3.5"><span className="font-semibold">{name}</span>{price && <span className="tabular-nums">{price}</span>}</li>;
              })}
            </ul>
          </div>
        )}
      </Split>
    </section>
  );
}

function TryATable({ branch }: { branch: Branch }) {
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
    <Card title="Try a table" note="See what a guest would be told. Nothing gets booked.">
      {!date ? (
        <p className="text-(--soft)">You have no open days in the next two weeks.</p>
      ) : (
        <div className="k-form">
          <Field id="reserve-date" label="Date">
            <Select id="reserve-date" value={date} onChange={(e) => pick(() => setPickedDate(e.target.value))}>
              {dates.map((d) => <option key={d} value={d}>{formatDate(d)}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="reserve-time" label="Time">
              <Select id="reserve-time" value={time} onChange={(e) => pick(() => setPickedTime(e.target.value))}>
                {times.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            {/* Parties of 10 or more are group bookings (screen 15). */}
            <Field id="reserve-guests" label="Guests">
              <Select id="reserve-guests" value={guests} onChange={(e) => pick(() => setGuests(Number(e.target.value)))}>
                {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
              </Select>
            </Field>
          </div>
          <div><Btn kind="soft" disabled={!time} busy={check.isFetching} onClick={() => time && setChecking({ branchId: branch.id, date, time, guests })}>Check</Btn></div>
          <p role="status" className="leading-relaxed empty:hidden">
            {check.data && <><b className={check.data.available ? "text-(--good)" : "text-(--warn)"}>{check.data.headline}</b><span className="block text-[15px] text-(--soft)">{check.data.message}</span></>}
          </p>
          <Failed error={check.error} fallback="We couldn’t check that. Try again." />
        </div>
      )}
    </Card>
  );
}

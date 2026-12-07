"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import {
  useProfile,
  useSaveProfile,
  type Profile as ProfileData,
  type ProfileInput,
  type VendorType,
} from "@/lib/api/listing";
import { useCurrentBranch } from "@/lib/api/me";
import { groupHours } from "@/lib/hours";
import { uploadFile, UploadError } from "@/lib/upload";
import type { Branch } from "@/store/vendor-store";
import { AddressMap, type LatLng } from "./address-map";
import { control, Field, inputClass, Select } from "./form-controls";
import {
  fromHoursDraft,
  HoursEditor,
  toHoursDraft,
  toRows,
  toWeekHours,
  validateHours,
  type HoursDraft,
  type HoursErrors,
} from "./hours-editor";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

const vendorTypeLabel: Record<VendorType, string> = { RESTAURANT: "Restaurant", HOTEL: "Hotel", TOUR: "Tour" };

// Only Nigeria until BRDRS lists the countries it operates in. A saved country outside it is kept.
const countries = ["Nigeria"];

// The backend takes any image link; these limits are the portal's.
const logoTypes = ["image/jpeg", "image/png", "image/webp"];
const logoMaxBytes = 5 * 1024 * 1024;

export function Profile() {
  const branchId = useCurrentBranch()?.id;
  const profile = useProfile(branchId);
  const save = useSaveProfile();
  // Bumped on Save and Discard, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden after navigating away (docs: guides/preserving-ui-state).
  // The draft is kept, but a "Changes saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Business Profile</h1>
        <Link href="/listing/preview" className={buttonClass}>
          Preview listing
        </Link>
      </div>

      {profile.isError ? (
        <div role="alert" className="mt-6 rounded-lg border border-line bg-white p-6">
          <p className="text-[15px]">{errorMessage(profile.error, "We couldn't load your profile.")}</p>
          <button type="button" onClick={() => profile.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !profile.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading your profile…
        </p>
      ) : (
        <ProfileForm
          key={resets}
          profile={profile.data}
          onEdit={() => setSaved(false)}
          onSubmit={(input) => {
            setSaved(false);
            save.mutate(input, {
              onSuccess: () => {
                setResets((n) => n + 1);
                setSaved(true);
              },
            });
          }}
        />
      )}

      {save.error && (
        <p role="alert" className="mt-6 text-right text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save your changes. Try again.")}
        </p>
      )}

      {/* Outside the form, so the status survives the remount on Save and is announced. */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <p role="status" className="text-sm text-success">
          {saved && "Changes saved"}
        </p>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            setResets((n) => n + 1);
            setSaved(false);
            save.reset();
          }}
        >
          Discard changes
        </button>
        <button
          type="submit"
          form="profile-form"
          disabled={!profile.data || save.isPending}
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {save.isPending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </>
  );
}

type Values = {
  name: string;
  vendorType: VendorType;
  category: string;
  description: string;
  phone: string;
  email: string;
  logoUrl: string | null;
  street: string;
  city: string;
  country: string;
  lat: string;
  lng: string;
};

type Errors = Partial<Record<keyof Values, string>>;

// "6.4490" → 6.449; null if it isn't a number between -limit and limit.
function parseCoordinate(value: string, limit: number) {
  if (!/^-?\d+(\.\d+)?$/.test(value.trim())) return null;
  const n = Number(value);
  return Math.abs(n) <= limit ? n : null;
}

function parsePosition(lat: string, lng: string): LatLng | null {
  const la = parseCoordinate(lat, 90);
  const ln = parseCoordinate(lng, 180);
  return la === null || ln === null ? null : { lat: la, lng: ln };
}

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (v.name.trim().length < 2) errors.name = "Enter the business name.";
  if (!v.description.trim()) errors.description = "Enter a description.";
  if (!v.phone.trim()) errors.phone = "Enter a phone number.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errors.email = "Enter an email address, like hello@example.com.";
  if (!v.street.trim()) errors.street = "Enter the street address.";
  if (!v.city.trim()) errors.city = "Enter the city.";
  // Both empty = no map pin yet.
  if (v.lat.trim() || v.lng.trim()) {
    if (parseCoordinate(v.lat, 90) === null) errors.lat = "Enter a latitude between -90 and 90.";
    if (parseCoordinate(v.lng, 180) === null) errors.lng = "Enter a longitude between -180 and 180.";
  }
  return errors;
}

function ProfileForm({
  profile,
  onEdit,
  onSubmit,
}: {
  profile: ProfileData;
  onEdit: () => void;
  onSubmit: (input: ProfileInput) => void;
}) {
  const { business, branch } = profile;
  const savedHours = toWeekHours(branch.openingHours);
  const savedPin = branch.latitude !== null && branch.longitude !== null ? { lat: branch.latitude, lng: branch.longitude } : null;

  const [values, setValues] = useState<Values>(() => ({
    name: business.name,
    vendorType: business.type,
    category: business.category ?? "",
    description: business.description ?? "",
    phone: business.phone ?? "",
    email: business.email ?? "",
    logoUrl: business.logoUrl,
    street: branch.streetAddress ?? "",
    city: branch.city ?? "",
    country: branch.country ?? countries[0],
    lat: savedPin?.lat.toFixed(4) ?? "",
    lng: savedPin?.lng.toFixed(4) ?? "",
  }));
  const [hours, setHours] = useState<HoursDraft>(() => toHoursDraft(savedHours));
  // Hours are only checked and sent once they're being edited, so a branch without hours can still save the rest.
  const [editingHours, setEditingHours] = useState(false);
  // The last valid coordinates, so a half-typed value leaves the pin where it is.
  const [pin, setPin] = useState<LatLng | null>(savedPin);
  const [movingPin, setMovingPin] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [hoursErrors, setHoursErrors] = useState<HoursErrors>({});

  const countryOptions = countries.includes(values.country) ? countries : [values.country, ...countries];

  function change(patch: Partial<Values>) {
    const next = { ...values, ...patch };
    setValues(next);
    if ("lat" in patch || "lng" in patch) {
      const position = parsePosition(next.lat, next.lng);
      if (position) setPin(position);
    }
    onEdit();
  }

  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    change({ [key]: e.target.value });

  // Also moves the pin, through change().
  const movePin = ({ lat, lng }: LatLng) => change({ lat: lat.toFixed(4), lng: lng.toFixed(4) });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(values);
    const foundHours = editingHours ? validateHours(hours) : {};
    // Render the errors now, so focus can move to the first one.
    flushSync(() => {
      setErrors(found);
      setHoursErrors(foundHours);
    });
    if (Object.keys(found).length > 0 || Object.keys(foundHours).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    const position = parsePosition(values.lat, values.lng);
    onSubmit({
      business: {
        name: values.name.trim(),
        type: values.vendorType,
        category: values.category.trim() || null,
        description: values.description.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        logoUrl: values.logoUrl,
      },
      branch: {
        id: branch.id,
        streetAddress: values.street.trim(),
        city: values.city.trim(),
        country: values.country,
        latitude: position?.lat ?? null,
        longitude: position?.lng ?? null,
        ...(editingHours ? { openingHours: toRows(fromHoursDraft(hours)) } : {}),
      },
    });
  }

  return (
    <form id="profile-form" noValidate onSubmit={handleSubmit} className="mt-6 grid items-start gap-5 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="rounded-lg border border-line bg-white p-6">
          <h2 className="text-lg font-semibold">Business details</h2>
          <div className="mt-5 flex flex-col gap-5">
            <LogoField url={values.logoUrl} onChange={(logoUrl) => change({ logoUrl })} />

            <Field id="profile-name" label="Business name" error={errors.name}>
              <input
                {...control("profile-name", errors.name)}
                maxLength={120}
                className={inputClass}
                value={values.name}
                onChange={set("name")}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="profile-type" label="Vendor type">
                <Select
                  id="profile-type"
                  value={values.vendorType}
                  onChange={(e) => change({ vendorType: e.target.value as VendorType })}
                >
                  {Object.entries(vendorTypeLabel).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              {/* Free text: BRDRS has no category list yet. */}
              <Field id="profile-category" label="Category">
                <input
                  id="profile-category"
                  maxLength={100}
                  placeholder="West African dining"
                  className={inputClass}
                  value={values.category}
                  onChange={set("category")}
                />
              </Field>
            </div>

            <Field id="profile-description" label="Description" error={errors.description}>
              <textarea
                {...control("profile-description", errors.description)}
                rows={3}
                maxLength={2000}
                className="field-sizing-content min-h-24 w-full rounded-md border border-line bg-white px-3 py-2.5 text-[15px] aria-invalid:border-red-600"
                value={values.description}
                onChange={set("description")}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="profile-phone" label="Phone" error={errors.phone}>
                <input
                  {...control("profile-phone", errors.phone)}
                  type="tel"
                  autoComplete="tel"
                  maxLength={30}
                  className={inputClass}
                  value={values.phone}
                  onChange={set("phone")}
                />
              </Field>
              <Field id="profile-email" label="Email" error={errors.email}>
                <input
                  {...control("profile-email", errors.email)}
                  type="email"
                  autoComplete="email"
                  maxLength={150}
                  className={inputClass}
                  value={values.email}
                  onChange={set("email")}
                />
              </Field>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-line bg-white p-6">
          <h2 id="profile-hours-heading" className="text-lg font-semibold">
            Opening hours
          </h2>
          {editingHours ? (
            <div className="mt-5">
              <HoursEditor
                id="profile-hours"
                labelledBy="profile-hours-heading"
                value={hours}
                errors={hoursErrors}
                onChange={(h) => {
                  setHours(h);
                  onEdit();
                }}
              />
            </div>
          ) : (
            <>
              {branch.openingHours.length === 0 ? (
                <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">No opening hours set yet.</p>
              ) : (
                <HoursTable hours={savedHours} />
              )}
              <button type="button" onClick={() => setEditingHours(true)} className={`mt-5 ${buttonClass}`}>
                {branch.openingHours.length === 0 ? "Add hours" : "Edit hours"}
              </button>
            </>
          )}
        </section>
      </div>

      <div className="min-w-0">
        <section className="rounded-lg border border-line bg-white p-6">
          <h2 className="text-lg font-semibold">Address &amp; map pin</h2>
          <div className="mt-5 flex flex-col gap-5">
            <Field id="profile-street" label="Street address" error={errors.street}>
              <input
                {...control("profile-street", errors.street)}
                autoComplete="street-address"
                maxLength={250}
                className={inputClass}
                value={values.street}
                onChange={set("street")}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="profile-city" label="City" error={errors.city}>
                <input
                  {...control("profile-city", errors.city)}
                  maxLength={100}
                  className={inputClass}
                  value={values.city}
                  onChange={set("city")}
                />
              </Field>
              <Field id="profile-country" label="Country">
                <Select id="profile-country" value={values.country} onChange={set("country")}>
                  {countryOptions.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <AddressMap
              position={pin}
              city={values.city}
              label={values.name.trim() || business.name}
              moving={movingPin}
              onMove={movePin}
            />

            <div className="grid grid-cols-2 gap-5">
              <Field id="profile-lat" label="Latitude" error={errors.lat}>
                <input
                  {...control("profile-lat", errors.lat)}
                  inputMode="decimal"
                  className={inputClass}
                  value={values.lat}
                  onChange={set("lat")}
                />
              </Field>
              <Field id="profile-lng" label="Longitude" error={errors.lng}>
                <input
                  {...control("profile-lng", errors.lng)}
                  inputMode="decimal"
                  className={inputClass}
                  value={values.lng}
                  onChange={set("lng")}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => setMovingPin((m) => !m)}
                className={`flex items-center gap-2 ${buttonClass}`}
              >
                <MapPin className="size-4" aria-hidden />
                {movingPin ? "Done" : "Move map pin"}
              </button>
              {movingPin && <p className="text-sm text-muted">Drag the pin, or click the map to place it.</p>}
            </div>
          </div>
        </section>

        <p className="mt-5 text-sm text-muted">
          Opening hours and address apply to {branch.name}. Manage other branches in{" "}
          <Link href="/listing/locations" className="text-brand hover:underline">
            Locations
          </Link>
          .
        </p>
      </div>
    </form>
  );
}

// The logo uploads as soon as it's picked; Save changes stores it.
function LogoField({ url, onChange }: { url: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    if (!logoTypes.includes(file.type)) return setError("Choose a JPG, PNG or WebP image.");
    if (file.size > logoMaxBytes) return setError("Choose an image of 5 MB or less.");
    setError(null);
    setPercent(0);
    try {
      onChange(await uploadFile(file, { folder: "vendorLogos", onProgress: setPercent }));
    } catch (err) {
      setError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
    } finally {
      setPercent(null);
    }
  }

  return (
    <div role="group" aria-labelledby="profile-logo-label">
      <p id="profile-logo-label" className="text-sm font-medium">
        Logo
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- an uploaded file on another host
          <img src={url} alt="Business logo" className="size-16 shrink-0 rounded-md border border-line object-cover" />
        ) : (
          <div aria-hidden className="size-16 shrink-0 rounded-md border border-dashed border-line bg-subtle" />
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={percent !== null} onClick={() => input.current?.click()} className={buttonClass}>
            {percent !== null ? `Uploading… ${percent}%` : url ? "Replace logo" : "Upload logo"}
          </button>
          {url && percent === null && (
            <button type="button" onClick={() => onChange(null)} className={buttonClass}>
              Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept={logoTypes.join(",")} hidden onChange={pick} />
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-sm text-muted">JPG, PNG or WebP, up to 5 MB. It shows in the sidebar and on your listing.</p>
      )}
    </div>
  );
}

// Below md each row renders as a stacked card; from md it's a normal table.
function HoursTable({ hours }: { hours: Branch["hours"] }) {
  return (
    <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
      <table className="w-full text-left text-[15px]">
        <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
          <tr>
            <th className="w-1/3 px-4 py-3 font-normal">Days</th>
            <th className="w-1/3 px-4 py-3 font-normal">Opens</th>
            <th className="px-4 py-3 font-normal">Closes</th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 md:table-row-group">
          {groupHours(hours).map((row) => (
            <tr
              key={row.days}
              className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
            >
              <td className="col-span-2 font-medium md:px-4 md:py-5 md:font-normal">{row.days}</td>
              {row.hours ? (
                <>
                  <td className="md:px-4 md:py-5">
                    <span className="text-muted md:hidden">Opens </span>
                    {row.hours.opensAt}
                  </td>
                  <td className="md:px-4 md:py-5">
                    <span className="text-muted md:hidden">Closes </span>
                    {row.hours.closesAt}
                  </td>
                </>
              ) : (
                <td colSpan={2} className="col-span-2 text-muted md:px-4 md:py-5">
                  Closed
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

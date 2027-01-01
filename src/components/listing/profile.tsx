"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MapPin } from "lucide-react";
import { businessWords } from "@/components/business-words";
import { Failed, Group, Loaded, Split } from "@/components/parts";
import { KitLink } from "@/kit/link";
import { Btn, Lines, Page } from "@/kit/kit";
import {
  useCountries,
  useProfile,
  useSaveProfile,
  type Profile as ProfileData,
  type ProfileInput,
  type VendorType,
} from "@/lib/api/listing";
import { useCurrentBranch } from "@/lib/api/me";
import { groupHours } from "@/lib/hours";
import { LIVE } from "@/lib/live";
import { uploadFile, UploadError } from "@/lib/upload";
import { tooSoon } from "@/lib/tooSoon";
import { AddressMap, type LatLng } from "./address-map";
import { control, Field, inputClass, Select } from "./form-controls";
import { HouseRules } from "./house-rules";
import {
  fromHoursDraft,
  HoursEditor,
  nextMorning,
  toHoursDraft,
  toRows,
  toWeekHours,
  validateHours,
  type HoursDraft,
  type HoursErrors,
} from "./hours-editor";

const hoursText = (h: { opensAt: string; closesAt: string } | null) =>
  !h ? "Closed" : h.opensAt === "00:00" && h.closesAt === "23:59" ? "All day and night" : `${h.opensAt} to ${h.closesAt}${nextMorning(h.opensAt, h.closesAt) ? " the next morning" : ""}`;

const vendorTypes: VendorType[] = ["HOTEL", "RESTAURANT", "TOUR", "SHOP", "TRANSPORT", "EVENTS"];
const categoryExample: Record<VendorType, string> = { HOTEL: "Boutique hotel", RESTAURANT: "West African dining", TOUR: "Boat trips", SHOP: "Carnival wear", TRANSPORT: "Airport pickup", EVENTS: "Rooftop parties" };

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
    <Page
      title="Business details"
      intro="Your name, how to reach you and where you are. Guests see this on everything you sell."
      actions={
        <>
          {/* Outside the form, so the status survives the remount on Save and is announced. */}
          <p role="status" className="font-semibold text-(--good) empty:hidden">{saved && "Saved"}</p>
          <Btn
            kind="soft"
            disabled={!profile.data}
            onClick={() => {
              setResets((n) => n + 1);
              setSaved(false);
              save.reset();
            }}
          >
            Undo changes
          </Btn>
          <Btn type="submit" form="profile-form" disabled={!profile.data} busy={save.isPending}>Save changes</Btn>
        </>
      }
    >
      <Failed error={save.error} fallback="We couldn’t save your changes. Try again." />
      <Loaded query={profile} what="your details">
        {(data) => (
          <ProfileForm
            key={resets}
            profile={data}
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
      </Loaded>
      {LIVE && profile.data && <HouseRules stays={profile.data.business.type === "HOTEL"} />}
    </Page>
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
  if (v.name.trim().length < 2) errors.name = "Add your business name.";
  if (!v.description.trim()) errors.description = "Say a little about your place.";
  if (!v.phone.trim()) errors.phone = "Add a phone number.";
  else if (/[^\d\s()+.-]/.test(v.phone) || v.phone.replace(/\D/g, "").length < 7) errors.phone = "Enter the whole number, with its country code.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errors.email = "Enter an email address, like hello@example.com.";
  if (!v.street.trim()) errors.street = "Add the street.";
  if (!v.city.trim()) errors.city = "Add the city.";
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
    country: branch.country ?? "Nigeria",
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

  const countryOptions = useCountries(values.country);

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

    if (tooSoon()) return;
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

  const input = (key: "name" | "category" | "phone" | "email" | "street" | "city" | "lat" | "lng", props: React.ComponentProps<"input">) => (
    <input {...control(`profile-${key}`, errors[key])} className={inputClass} value={values[key]} onChange={set(key)} {...props} />
  );

  return (
    <form id="profile-form" noValidate onSubmit={handleSubmit}>
      <Split
        aside={
          <Group title="Where you are" note={<>For {branch.name}. Your other places are in <KitLink to="/listing/locations" className="k-link">Locations</KitLink>.</>}>
            <div className="k-form">
              <Field id="profile-street" label="Street" error={errors.street}>{input("street", { autoComplete: "street-address", maxLength: 250 })}</Field>
              <div className="grid grid-cols-2 gap-4">
                <Field id="profile-city" label="City" error={errors.city}>{input("city", { maxLength: 100 })}</Field>
                <Field id="profile-country" label="Country">
                  <Select id="profile-country" value={values.country} onChange={set("country")}>
                    {countryOptions.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
              <AddressMap position={pin} city={values.city} label={values.name.trim() || business.name} moving={movingPin} onMove={movePin} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Btn small kind="soft" onClick={() => setMovingPin((m) => !m)}><MapPin aria-hidden />{movingPin ? "Done" : "Move the pin"}</Btn>
                {movingPin && <p className="text-[15px] text-(--soft)">Drag it, or press the map where you are.</p>}
              </div>
              <details open={errors.lat || errors.lng ? true : undefined}>
                <summary className="k-link -my-2.5 w-fit cursor-pointer py-3 text-[15px]">Type the exact position</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <Field id="profile-lat" label="Latitude" error={errors.lat}>{input("lat", { inputMode: "decimal" })}</Field>
                  <Field id="profile-lng" label="Longitude" error={errors.lng}>{input("lng", { inputMode: "decimal" })}</Field>
                </div>
              </details>
            </div>
          </Group>
        }
      >
        <div className="k-form gap-5">
          <LogoField url={values.logoUrl} onChange={(logoUrl) => change({ logoUrl })} />
          <Field id="profile-name" label="Business name" error={errors.name}>{input("name", { maxLength: 120 })}</Field>
          <div className="k-two">
            <Field id="profile-type" label="Kind of business">
              <Select id="profile-type" value={values.vendorType} onChange={(e) => change({ vendorType: e.target.value as VendorType })}>
                {vendorTypes.map((type) => <option key={type} value={type}>{businessWords[type].kind}</option>)}
              </Select>
            </Field>
            {/* Free text: BRDRS has no category list yet. */}
            <Field id="profile-category" label="In a few words (optional)">{input("category", { maxLength: 100, placeholder: categoryExample[values.vendorType] })}</Field>
          </div>
          <Field id="profile-description" label="About you" error={errors.description} hint="Two or three sentences. Say what makes you different.">
            <textarea
              {...control("profile-description", errors.description)}
              rows={4}
              maxLength={2000}
              className={`${inputClass} field-sizing-content`}
              value={values.description}
              onChange={set("description")}
            />
          </Field>
          <div className="k-two">
            <Field id="profile-phone" label="Phone" error={errors.phone}>{input("phone", { type: "tel", autoComplete: "tel", maxLength: 30 })}</Field>
            <Field id="profile-email" label="Email" error={errors.email}>{input("email", { type: "email", autoComplete: "email", maxLength: 150 })}</Field>
          </div>
        </div>

        <Group
          id="profile-hours-heading"
          title={values.vendorType === "HOTEL" ? "Front desk hours" : "Opening hours"}
          action={!editingHours && <Btn small kind="soft" onClick={() => setEditingHours(true)}>{branch.openingHours.length === 0 ? "Add hours" : "Change hours"}</Btn>}
        >
          {editingHours ? (
            <HoursEditor
              id="profile-hours"
              labelledBy="profile-hours-heading"
              value={hours}
              errors={hoursErrors}
              onChange={(h) => {
                setHours(h);
                setHoursErrors({});
                onEdit();
              }}
            />
          ) : branch.openingHours.length === 0 ? (
            <p className="text-(--soft)">Not set yet. Guests won’t know when you’re open.</p>
          ) : (
            <Lines rows={groupHours(savedHours).map((row) => ({ label: row.days === "Monday–Sunday" ? "Every day" : row.days.replace("–", " to "), value: hoursText(row.hours) }))} />
          )}
        </Group>
      </Split>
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
    if (!logoTypes.includes(file.type)) return setError("Use a JPG, PNG or WebP picture.");
    if (file.size > logoMaxBytes) return setError("That one is over 5 MB. Try a smaller one.");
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
    <div role="group" aria-labelledby="profile-logo-label" className="flex flex-wrap items-center gap-5">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- an uploaded file on another host
        <img src={url} alt="Your logo" className="size-20 shrink-0 rounded-(--r) object-cover" />
      ) : (
        <span aria-hidden className="size-20 shrink-0 rounded-(--r) border-2 border-dashed border-(--line-2)" />
      )}
      <div className="min-w-0 flex-1">
        <p id="profile-logo-label" className="k-legend">Logo</p>
        <p className={`mt-0.5 text-[15px] ${error ? "font-semibold text-(--bad)" : "text-(--soft)"}`} role={error ? "alert" : undefined}>{error ?? "JPG, PNG or WebP, up to 5 MB."}</p>
        <div className="k-acts mt-3">
          <Btn small kind="soft" disabled={percent !== null} onClick={() => input.current?.click()}>
            {percent !== null ? `Uploading ${percent}%` : url ? "Change logo" : "Add a logo"}
          </Btn>
          {url && percent === null && <Btn small kind="ghost" onClick={() => onChange(null)}>Remove</Btn>}
        </div>
        <input ref={input} type="file" accept={logoTypes.join(",")} hidden onChange={pick} />
      </div>
    </div>
  );
}

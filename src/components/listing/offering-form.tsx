"use client";

// Not shown: /listing/products sends people to /listings, which still runs on samples. This holds the working
// calls. TODO(backend): use them there, then delete this file.

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ImageIcon, Upload } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { Day } from "@/lib/api/listing";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import {
  offeringKindFor,
  useDeleteOffering,
  useOffering,
  useSaveOffering,
  type Offering,
  type OfferingInput,
  type OfferingKind,
} from "@/lib/api/offerings";
import { weekdayLabel, weekdayShortLabel } from "@/lib/labels";
import { uploadFile, UploadError } from "@/lib/upload";
import { weekdays, type Weekday } from "@/store/vendor-store";
import { AmountInput, control, Field, inputClass, pickedTimes, Select, TimeList } from "./form-controls";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const checkboxClass = "size-4 shrink-0 accent-brand";
const card = "rounded-lg border border-line bg-white p-6";

// The backend stores the category as free text. A saved category outside this list is kept.
const categories = ["Starter", "Main course", "Set menu", "Dessert", "Drinks"];
// Set menus are priced and limited per guest; everything else per portion (screen 04's footnote).
const perGuestCategory = "Set menu";

const dietaryTags = [
  { key: "vegetarian", label: "Vegetarian" },
  { key: "glutenFree", label: "Gluten-free" },
  { key: "spicy", label: "Spicy" },
] as const;
type DietaryTag = (typeof dietaryTags)[number]["key"];

const maxDepartures = 12; // the backend's limit per package

// Wording that changes with what's being sold.
const copy: Record<OfferingKind, { section: string; noun: string; name: string; isNew: string; show: string }> = {
  MENU_ITEM: { section: "Menu item", noun: "item", name: "Item name", isNew: "New menu item", show: "Show on public menu" },
  ROOM_TYPE: { section: "Room type", noun: "room type", name: "Room type name", isNew: "New room type", show: "Show on your listing" },
  TOUR_PACKAGE: { section: "Tour package", noun: "package", name: "Package name", isNew: "New tour package", show: "Show on your listing" },
};

// /listing/products/edit?id=<offering uuid>
export function EditOffering() {
  const id = useSearchParams().get("id") ?? "";
  const offering = useOffering(id);

  if (id === "" || (offering.error instanceof ApiError && offering.error.status === 404)) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Offering not found</h1>
        <p className="mt-3 text-[15px] text-muted">Check the link, or find the offering in your products.</p>
        <Link href="/listing/products" className={`mt-6 inline-block ${buttonClass}`}>
          Back to products
        </Link>
      </>
    );
  }
  if (offering.isError) {
    return (
      <div role="alert">
        <p className="text-[15px]">{errorMessage(offering.error, "We couldn't load this offering.")}</p>
        <button type="button" onClick={() => offering.refetch()} className={`mt-4 ${buttonClass}`}>
          Try again
        </button>
      </div>
    );
  }
  if (!offering.data) {
    return (
      <p role="status" className="text-[15px] text-muted">
        Loading the offering…
      </p>
    );
  }
  return <OfferingEditor item={offering.data} />;
}

export function OfferingEditor({ item }: { item: Offering | null }) {
  const router = useRouter();
  const vendorType = useMe().vendor.type;
  // A new offering is what the vendor's type sells; a saved one keeps its own kind.
  const kind = item?.kind ?? offeringKindFor[vendorType];
  // Bumped on Save and Cancel. Next keeps this page alive after leaving it
  // (docs: guides/preserving-ui-state), so the next visit starts from the saved values.
  const [resets, setResets] = useState(0);

  function done() {
    setResets((n) => n + 1);
    router.push("/listing/products");
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-semibold">{item ? "Edit Offering" : "Add Offering"}</h1>
          <p className="mt-3 text-[15px] text-muted">{item ? item.name : copy[kind].isNew}</p>
        </div>
        <Link href="/listing/products" className={`shrink-0 ${buttonClass}`}>
          Back to products
        </Link>
      </div>

      {/* The edit page stays mounted while ?id= changes, so a new id needs a fresh form. */}
      <OfferingForm key={`${item?.id}-${resets}`} kind={kind} item={item} onDone={done} />
    </>
  );
}

type Values = {
  name: string;
  category: string; // menu items
  description: string;
  price: string;
  limit: string; // capacity: portions or guests per slot, rooms available, or guests per departure
  maxGuests: string; // room types
  branchId: string; // "" = all branches
  days: Weekday[]; // menu items and tours
  preOrder: boolean; // menu items
  showOnMenu: boolean;
  allergens: string;
  dietary: DietaryTag[];
  bedType: string;
  checkIn: string; // "HH:mm" or ""
  checkOut: string;
  durationHours: string;
  departures: string[]; // "HH:mm", "" for one not picked yet
  meetingPoint: string;
  includes: string;
  imageUrl: string | null;
};

type Errors = Partial<Record<"name" | "price" | "limit" | "maxGuests" | "days" | "durationHours" | "departures", string>>;

// "6,500" → 6500
const parseWhole = (text: string) => Number(text.replace(/[,\s]/g, ""));
const isWhole = (text: string, min: number, max: number) =>
  /^\d+$/.test(text.replace(/[,\s]/g, "")) && parseWhole(text) >= min && parseWhole(text) <= max;

function validate(kind: OfferingKind, v: Values): Errors {
  const errors: Errors = {};
  if (v.name.trim().length < 2) errors.name = `Enter the ${copy[kind].noun} name.`;
  if (!isWhole(v.price, 1, Number.MAX_SAFE_INTEGER)) errors.price = "Enter a price in whole naira, like 6,500.";
  if (kind === "ROOM_TYPE") {
    if (!isWhole(v.limit, 0, 10000)) errors.limit = "Enter how many of these rooms you have, from 0 to 10,000.";
    if (!isWhole(v.maxGuests, 1, 100)) errors.maxGuests = "Enter 1 to 100 guests.";
  } else if (!isWhole(v.limit, 1, 10000)) {
    errors.limit = "Enter at least 1.";
  }
  if (kind !== "ROOM_TYPE" && v.days.length === 0) errors.days = "Choose at least one day.";
  if (kind === "TOUR_PACKAGE") {
    const hours = Number(v.durationHours);
    if (v.durationHours.trim() && !(hours > 0 && hours <= 240)) errors.durationHours = "Enter up to 240 hours, like 2 or 1.5.";
    if (pickedTimes(v.departures).length === 0) errors.departures = "Add at least one departure time.";
  }
  return errors;
}

const toDays = (v: Values) => weekdays.filter((d) => v.days.includes(d)).map((d) => d.toUpperCase() as Day); // in week order

function toInput(kind: OfferingKind, v: Values): OfferingInput {
  const base = {
    name: v.name.trim(),
    description: v.description.trim() || null,
    price: parseWhole(v.price),
    imageUrl: v.imageUrl,
    capacity: parseWhole(v.limit),
    // The design has one checkbox, so it sets both: drafts stay off the listing.
    showOnPublic: v.showOnMenu,
    status: v.showOnMenu ? ("ACTIVE" as const) : ("DRAFT" as const),
    branchId: v.branchId || null,
  };
  if (kind === "ROOM_TYPE") {
    return {
      ...base,
      kind,
      priceUnit: "PER_NIGHT",
      maxGuests: Number(v.maxGuests),
      // An empty time is left out: the backend refuses "" for a time, so a saved one can't be cleared.
      details: { bedType: v.bedType.trim(), checkInTime: v.checkIn || undefined, checkOutTime: v.checkOut || undefined },
    };
  }
  if (kind === "TOUR_PACKAGE") {
    return {
      ...base,
      kind,
      priceUnit: "PER_PERSON",
      availableDays: toDays(v),
      details: {
        durationHours: v.durationHours.trim() ? Number(v.durationHours) : undefined,
        departureTimes: pickedTimes(v.departures),
        meetingPoint: v.meetingPoint.trim(),
        includes: v.includes.trim(),
      },
    };
  }
  return {
    ...base,
    kind,
    category: v.category || null,
    priceUnit: v.category === perGuestCategory ? "PER_GUEST" : "PER_PORTION",
    availableDays: toDays(v),
    allowPreOrder: v.preOrder,
    details: {
      allergens: v.allergens.trim(),
      vegetarian: v.dietary.includes("vegetarian"),
      glutenFree: v.dietary.includes("glutenFree"),
      spicy: v.dietary.includes("spicy"),
    },
  };
}

// Same rules as the Photos tab.
const imageTypes = ["image/jpeg", "image/png"];
const maxImageSize = 10 * 1024 * 1024;

function OfferingForm({ kind, item, onDone }: { kind: OfferingKind; item: Offering | null; onDone: () => void }) {
  const { branches } = useMe();
  const currentBranchId = useCurrentBranch()?.id ?? "";
  const save = useSaveOffering();

  const [values, setValues] = useState<Values>(() => ({
    name: item?.name ?? "",
    category: item ? (item.category ?? "") : "Main course",
    description: item?.description ?? "",
    price: item ? item.price.toLocaleString("en-US") : "",
    limit: item?.capacity != null ? item.capacity.toLocaleString("en-US") : "",
    maxGuests: item?.maxGuests != null ? String(item.maxGuests) : "2",
    branchId: item ? (item.branchId ?? "") : currentBranchId,
    days: item ? item.availableDays.map((d) => d.toLowerCase() as Weekday) : weekdays,
    preOrder: item?.allowPreOrder ?? false,
    showOnMenu: item ? item.status === "ACTIVE" && item.showOnPublic : true,
    allergens: item?.details.allergens ?? "",
    dietary: dietaryTags.filter((t) => item?.details[t.key]).map((t) => t.key),
    bedType: item?.details.bedType ?? "",
    checkIn: item?.details.checkInTime ?? (item ? "" : "14:00"),
    checkOut: item?.details.checkOutTime ?? (item ? "" : "11:00"),
    durationHours: item?.details.durationHours != null ? String(item.details.durationHours) : "",
    departures: item?.details.departureTimes ?? [""], // a new package starts with one time to pick
    meetingPoint: item?.details.meetingPoint ?? "",
    includes: item?.details.includes ?? "",
    imageUrl: item?.imageUrl ?? null,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const words = copy[kind];
  const perGuest = kind === "MENU_ITEM" && values.category === perGuestCategory;
  const currency = item?.currency ?? "NGN";
  const categoryOptions = categories.includes(values.category) ? categories : [values.category, ...categories];
  const change = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));
  const set =
    (key: Exclude<keyof Values, "days" | "preOrder" | "showOnMenu" | "dietary" | "imageUrl" | "departures">) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      change({ [key]: e.target.value });

  const priceLabel = {
    MENU_ITEM: perGuest ? "Price per guest" : "Price per portion",
    ROOM_TYPE: "Nightly rate",
    TOUR_PACKAGE: "Price per person",
  }[kind];
  const limitLabel = {
    MENU_ITEM: perGuest ? "Guests per slot" : "Daily portion limit",
    ROOM_TYPE: "Rooms available",
    TOUR_PACKAGE: "Guests per departure",
  }[kind];

  async function pickPhoto(file: File) {
    if (!imageTypes.includes(file.type)) return setPhotoError("Choose a JPG or PNG file.");
    if (file.size > maxImageSize) return setPhotoError("Photos can be up to 10 MB.");
    setPhotoError("");
    setUploadPercent(0);
    try {
      const url = await uploadFile(file, { folder: "vendorOfferings", onProgress: setUploadPercent });
      change({ imageUrl: url });
    } catch (error) {
      setPhotoError(error instanceof UploadError ? error.message : "The upload failed. Try again.");
    } finally {
      setUploadPercent(null);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(kind, values);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    save.mutate({ id: item?.id ?? null, input: toInput(kind, values) }, { onSuccess: onDone });
  }

  const uploading = uploadPercent !== null;

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6">
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_356px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">{words.section}</h2>
            <div className="mt-5 flex flex-col gap-5">
              <div className={`grid gap-5 ${kind === "MENU_ITEM" ? "sm:grid-cols-2" : ""}`}>
                <Field id="item-name" label={words.name} error={errors.name}>
                  <input
                    {...control("item-name", errors.name)}
                    maxLength={120}
                    className={inputClass}
                    value={values.name}
                    onChange={set("name")}
                  />
                </Field>
                {kind === "MENU_ITEM" && (
                  <Field id="item-category" label="Category">
                    <Select id="item-category" value={values.category} onChange={set("category")}>
                      {categoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c || "No category"}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </div>

              <Field id="item-description" label="Description">
                <textarea
                  id="item-description"
                  rows={3}
                  maxLength={1000}
                  className="field-sizing-content min-h-24 w-full rounded-md border border-line bg-white px-3 py-2.5 text-[15px]"
                  value={values.description}
                  onChange={set("description")}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="item-price" label={priceLabel} error={errors.price}>
                  <AmountInput
                    {...control("item-price", errors.price)}
                    value={values.price}
                    onValueChange={(price) => change({ price })}
                  />
                </Field>
                {/* Not sent: new offerings are NGN (the backend's default), and the form doesn't change a saved currency. */}
                <Field id="item-currency" label="Currency">
                  <Select id="item-currency" defaultValue={currency}>
                    <option value={currency}>{currency === "NGN" ? "NGN — Nigerian naira" : currency}</option>
                  </Select>
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="item-limit" label={limitLabel} error={errors.limit}>
                  <AmountInput
                    {...control("item-limit", errors.limit)}
                    value={values.limit}
                    onValueChange={(limit) => change({ limit })}
                  />
                </Field>
                {kind === "ROOM_TYPE" && (
                  <Field id="item-max-guests" label="Guests per room" error={errors.maxGuests}>
                    <input
                      {...control("item-max-guests", errors.maxGuests)}
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      className={inputClass}
                      value={values.maxGuests}
                      onChange={set("maxGuests")}
                    />
                  </Field>
                )}
                <Field id="item-branch" label="Available at">
                  <Select id="item-branch" value={values.branchId} onChange={set("branchId")}>
                    <option value="">All branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {kind !== "ROOM_TYPE" && (
                <fieldset aria-describedby={errors.days ? "item-days-error" : undefined}>
                  <legend className="text-sm font-medium">{kind === "TOUR_PACKAGE" ? "Runs on" : "Served on"}</legend>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                    {weekdays.map((day) => (
                      <label key={day} className="flex items-center gap-2 text-[15px]">
                        <input
                          type="checkbox"
                          className={checkboxClass}
                          aria-invalid={errors.days ? true : undefined}
                          checked={values.days.includes(day)}
                          onChange={(e) =>
                            change({ days: e.target.checked ? [...values.days, day] : values.days.filter((d) => d !== day) })
                          }
                        />
                        <span aria-hidden>{weekdayShortLabel[day]}</span>
                        <span className="sr-only">{weekdayLabel[day]}</span>
                      </label>
                    ))}
                  </div>
                  {errors.days && (
                    <p id="item-days-error" className="mt-1.5 text-sm text-red-600">
                      {errors.days}
                    </p>
                  )}
                </fieldset>
              )}

              <div className="flex flex-wrap gap-x-6 gap-y-3">
                {kind === "MENU_ITEM" && (
                  <label className="flex items-center gap-3 text-[15px]">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={values.preOrder}
                      onChange={(e) => change({ preOrder: e.target.checked })}
                    />
                    Available for pre-order
                  </label>
                )}
                <label className="flex items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={values.showOnMenu}
                    onChange={(e) => change({ showOnMenu: e.target.checked })}
                  />
                  {words.show}
                </label>
              </div>
            </div>
          </section>

          {kind === "MENU_ITEM" && (
            <section className={card}>
              <h2 className="text-lg font-semibold">Dietary &amp; allergen notes</h2>
              <div className="mt-5 flex flex-col gap-5">
                <Field id="item-allergens" label="Allergens">
                  <input
                    id="item-allergens"
                    maxLength={500}
                    className={inputClass}
                    value={values.allergens}
                    onChange={set("allergens")}
                  />
                </Field>
                <fieldset>
                  <legend className="sr-only">Dietary tags</legend>
                  <div className="flex flex-wrap gap-x-6 gap-y-3">
                    {dietaryTags.map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-3 text-[15px]">
                        <input
                          type="checkbox"
                          className={checkboxClass}
                          checked={values.dietary.includes(key)}
                          onChange={(e) =>
                            change({
                              dietary: e.target.checked ? [...values.dietary, key] : values.dietary.filter((t) => t !== key),
                            })
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </section>
          )}

          {kind === "ROOM_TYPE" && (
            <section className={card}>
              <h2 className="text-lg font-semibold">Room details</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                <Field id="room-bed" label="Bed type">
                  <input
                    id="room-bed"
                    maxLength={60}
                    placeholder="Double bed"
                    className={inputClass}
                    value={values.bedType}
                    onChange={set("bedType")}
                  />
                </Field>
                <Field id="room-check-in" label="Check-in from">
                  <input id="room-check-in" type="time" className={inputClass} value={values.checkIn} onChange={set("checkIn")} />
                </Field>
                <Field id="room-check-out" label="Check-out by">
                  <input id="room-check-out" type="time" className={inputClass} value={values.checkOut} onChange={set("checkOut")} />
                </Field>
              </div>
            </section>
          )}

          {kind === "TOUR_PACKAGE" && (
            <section className={card}>
              <h2 className="text-lg font-semibold">Tour details</h2>
              <div className="mt-5 flex flex-col gap-5">
                <div className="sm:w-40">
                  <Field id="tour-duration" label="Duration (hours)" error={errors.durationHours}>
                    <input
                      {...control("tour-duration", errors.durationHours)}
                      inputMode="decimal"
                      className={inputClass}
                      value={values.durationHours}
                      onChange={set("durationHours")}
                    />
                  </Field>
                </div>
                <fieldset>
                  <legend className="text-sm font-medium">Departure times</legend>
                  <div className="mt-2">
                    <TimeList
                      label="Departure time"
                      times={values.departures}
                      onChange={(departures) => change({ departures })}
                      max={maxDepartures}
                      invalid={!!errors.departures}
                      describedBy={errors.departures ? "tour-departures-error" : undefined}
                    />
                  </div>
                  {errors.departures && (
                    <p id="tour-departures-error" className="mt-1.5 text-sm text-red-600">
                      {errors.departures}
                    </p>
                  )}
                </fieldset>
                <Field id="tour-meeting" label="Meeting point">
                  <input
                    id="tour-meeting"
                    maxLength={250}
                    placeholder="For example: Freedom Park main gate"
                    className={inputClass}
                    value={values.meetingPoint}
                    onChange={set("meetingPoint")}
                  />
                </Field>
                <Field id="tour-includes" label="What's included">
                  <textarea
                    id="tour-includes"
                    rows={2}
                    maxLength={500}
                    className="field-sizing-content min-h-20 w-full rounded-md border border-line bg-white px-3 py-2.5 text-[15px]"
                    value={values.includes}
                    onChange={set("includes")}
                  />
                </Field>
              </div>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Photo</h2>
            <div className="mt-5">
              {values.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on the upload service's bucket
                <img src={values.imageUrl} alt={values.name.trim() || "Offering photo"} className="aspect-5/3 w-full rounded-md object-cover" />
              ) : (
                <div className="grid aspect-5/3 w-full place-items-center rounded-md bg-subtle text-muted">
                  <ImageIcon className="size-8" aria-hidden />
                </div>
              )}
            </div>
            {/* Hidden; the button opens it, so it's reachable by keyboard. */}
            <input
              ref={fileInput}
              type="file"
              accept={imageTypes.join(",")}
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) pickPhoto(file);
                e.target.value = ""; // so picking the same file again still fires a change
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
              className={`mt-5 flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${buttonClass}`}
            >
              <Upload className="size-4" aria-hidden />
              {uploading ? `Uploading… ${uploadPercent}%` : values.imageUrl ? "Replace photo" : "Upload photo"}
            </button>
            <p className="mt-2 text-[13px] text-muted">JPG or PNG, up to 10 MB</p>
            {photoError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {photoError}
              </p>
            )}
          </section>
        </div>
      </div>

      {save.error && (
        <p role="alert" className="mt-6 text-right text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save this offering. Try again.")}
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {item && <DeleteOffering item={item} onDeleted={onDone} />}
        <button type="button" onClick={onDone} className={buttonClass}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={uploading || save.isPending}
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {save.isPending ? "Saving…" : "Save offering"}
        </button>
      </div>
    </form>
  );
}

// Left of Save. No delete control in the design; the backend archives an offering that bookings use.
function DeleteOffering({ item, onDeleted }: { item: Offering; onDeleted: () => void }) {
  const remove = useDeleteOffering();
  const [confirming, setConfirming] = useState(false);
  const dangerClass =
    "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`mr-auto ${dangerClass}`}>
        Delete offering
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby="delete-offering-title" className="mr-auto w-full rounded-md border border-line bg-white p-4 sm:w-auto">
      <p id="delete-offering-title" className="text-[15px] font-medium">
        Delete {item.name}?
      </p>
      <p className="mt-1 text-sm text-muted">
        It leaves your listing. If guests have booked it, it&apos;s archived instead so their bookings keep it.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" autoFocus onClick={() => setConfirming(false)} className={buttonClass}>
          Keep offering
        </button>
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(item.id, { onSuccess: onDeleted })}
          className={dangerClass}
        >
          {remove.isPending ? "Deleting…" : "Delete"}
        </button>
      </div>
      {remove.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(remove.error, "We couldn't delete this offering. Try again.")}
        </p>
      )}
    </div>
  );
}

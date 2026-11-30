"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ImageIcon, Upload } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { Day } from "@/lib/api/listing";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { useOffering, useSaveMenuItem, type MenuItemInput, type Offering } from "@/lib/api/offerings";
import { weekdayLabel, weekdayShortLabel } from "@/lib/labels";
import { uploadFile, UploadError } from "@/lib/upload";
import { roomTypeExamples, tourPackageExamples, weekdays, type Weekday } from "@/store/vendor-store";
import { control, Field, inputClass, Select } from "./form-controls";
import { SetupTabs } from "./setup-tabs";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const checkboxClass = "size-4 shrink-0 accent-brand";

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
          <p className="mt-3 text-[15px] text-muted">{item ? item.name : "New menu item"}</p>
        </div>
        <Link href="/listing/products" className={`shrink-0 ${buttonClass}`}>
          Back to products
        </Link>
      </div>

      <div className="mt-6">
        <SetupTabs
          label="Offering type"
          tabs={[
            { label: "Restaurant item", href: "#menu-item" },
            { label: "Hotel room type", href: "#example-hotel" },
            { label: "Tour package", href: "#example-tour" },
          ]}
        />
      </div>

      {/* The edit page stays mounted while ?id= changes, so a new id needs a fresh form. */}
      <OfferingForm key={`${item?.id}-${resets}`} item={item} onDone={done} />
    </>
  );
}

type Values = {
  name: string;
  category: string;
  description: string;
  price: string;
  limit: string;
  branchId: string; // "" = all branches
  days: Weekday[];
  preOrder: boolean;
  showOnMenu: boolean;
  allergens: string;
  dietary: DietaryTag[];
  imageUrl: string | null;
};

type Errors = Partial<Record<"name" | "price" | "limit" | "days", string>>;

// "6,500" → 6500
const parsePrice = (price: string) => Number(price.replace(/[,\s]/g, ""));

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (v.name.trim().length < 2) errors.name = "Enter the item name.";
  if (!/^\d+$/.test(v.price.replace(/[,\s]/g, "")) || parsePrice(v.price) < 1)
    errors.price = "Enter a price in whole naira, like 6,500.";
  if (!/^\d+$/.test(v.limit) || Number(v.limit) < 1) errors.limit = "Enter at least 1.";
  if (v.days.length === 0) errors.days = "Choose at least one day.";
  return errors;
}

function toInput(v: Values): MenuItemInput {
  return {
    name: v.name.trim(),
    category: v.category || null,
    description: v.description.trim() || null,
    price: parsePrice(v.price),
    priceUnit: v.category === perGuestCategory ? "PER_GUEST" : "PER_PORTION",
    imageUrl: v.imageUrl,
    capacity: Number(v.limit),
    availableDays: weekdays.filter((d) => v.days.includes(d)).map((d) => d.toUpperCase() as Day), // in week order
    allowPreOrder: v.preOrder,
    // The design has one checkbox, so it sets both: draft items stay off the public menu.
    showOnPublic: v.showOnMenu,
    status: v.showOnMenu ? "ACTIVE" : "DRAFT",
    branchId: v.branchId || null,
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

function OfferingForm({ item, onDone }: { item: Offering | null; onDone: () => void }) {
  const { branches } = useMe();
  const currentBranchId = useCurrentBranch()?.id ?? "";
  const save = useSaveMenuItem();

  const [values, setValues] = useState<Values>(() => ({
    name: item?.name ?? "",
    category: item ? (item.category ?? "") : "Main course",
    description: item?.description ?? "",
    price: item ? item.price.toLocaleString("en-US") : "",
    limit: item?.capacity != null ? String(item.capacity) : "",
    branchId: item ? (item.branchId ?? "") : currentBranchId,
    days: item ? item.availableDays.map((d) => d.toLowerCase() as Weekday) : weekdays,
    preOrder: item?.allowPreOrder ?? false,
    showOnMenu: item ? item.status === "ACTIVE" && item.showOnPublic : true,
    allergens: item?.details.allergens ?? "",
    dietary: dietaryTags.filter((t) => item?.details[t.key]).map((t) => t.key),
    imageUrl: item?.imageUrl ?? null,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const perGuest = values.category === perGuestCategory;
  const currency = item?.currency ?? "NGN";
  const categoryOptions = categories.includes(values.category) ? categories : [values.category, ...categories];
  const change = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));
  const set = (key: "name" | "category" | "description" | "price" | "limit" | "branchId" | "allergens") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change({ [key]: e.target.value });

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
    const found = validate(values);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    save.mutate({ id: item?.id ?? null, input: toInput(values) }, { onSuccess: onDone });
  }

  const uploading = uploadPercent !== null;

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6">
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_356px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section id="menu-item" className="scroll-mt-6 rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Menu item</h2>
            <div className="mt-5 flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="item-name" label="Item name" error={errors.name}>
                  <input
                    {...control("item-name", errors.name)}
                    maxLength={120}
                    className={inputClass}
                    value={values.name}
                    onChange={set("name")}
                  />
                </Field>
                <Field id="item-category" label="Category">
                  <Select id="item-category" value={values.category} onChange={set("category")}>
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c || "No category"}
                      </option>
                    ))}
                  </Select>
                </Field>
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
                <Field id="item-price" label={perGuest ? "Price per guest" : "Price per portion"} error={errors.price}>
                  <input
                    {...control("item-price", errors.price)}
                    inputMode="numeric"
                    className={inputClass}
                    value={values.price}
                    onChange={set("price")}
                  />
                </Field>
                {/* Not sent: new items are NGN (the backend's default), and the form doesn't change an item's currency. */}
                <Field id="item-currency" label="Currency">
                  <Select id="item-currency" defaultValue={currency}>
                    <option value={currency}>{currency === "NGN" ? "NGN — Nigerian naira" : currency}</option>
                  </Select>
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="item-limit" label={perGuest ? "Guests per slot" : "Daily portion limit"} error={errors.limit}>
                  <input
                    {...control("item-limit", errors.limit)}
                    type="number"
                    min={1}
                    step={1}
                    className={inputClass}
                    value={values.limit}
                    onChange={set("limit")}
                  />
                </Field>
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

              <fieldset aria-describedby={errors.days ? "item-days-error" : undefined}>
                <legend className="text-sm font-medium">Served on</legend>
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

              <div className="flex flex-wrap gap-x-6 gap-y-3">
                <label className="flex items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={values.preOrder}
                    onChange={(e) => change({ preOrder: e.target.checked })}
                  />
                  Available for pre-order
                </label>
                <label className="flex items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={values.showOnMenu}
                    onChange={(e) => change({ showOnMenu: e.target.checked })}
                  />
                  Show on public menu
                </label>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-line bg-white p-6">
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
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Item photo</h2>
            <div className="mt-5">
              {values.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on the upload service's bucket
                <img src={values.imageUrl} alt={values.name.trim() || "Item photo"} className="aspect-5/3 w-full rounded-md object-cover" />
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

          <VendorTypeExamples />
        </div>
      </div>

      {save.error && (
        <p role="alert" className="mt-6 text-right text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save this offering. Try again.")}
        </p>
      )}

      <div className="mt-6 flex justify-end gap-3">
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

// Static examples of the other vendor setups (spec, Decisions): shown as values, not inputs.
function VendorTypeExamples() {
  const room = roomTypeExamples[0];
  const tour = tourPackageExamples[0];
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">Vendor-type field examples</h2>
      <Example
        id="example-hotel"
        title={`Hotel · ${room.name}`}
        fields={[
          ["Nightly rate · NGN", room.nightlyRate.toLocaleString("en-US")],
          ["Rooms available", String(room.rooms)],
        ]}
        note={`${room.details} Room types replace menu categories.`}
      />
      <Example
        id="example-tour"
        title={`Tour · ${tour.name}`}
        fields={[
          ["Per guest · NGN", tour.pricePerGuest.toLocaleString("en-US")],
          ["Guests per slot", String(tour.guestsPerSlot)],
        ]}
        note={tour.details}
      />
    </section>
  );
}

function Example({ id, title, fields, note }: { id: string; title: string; fields: [string, string][]; note: string }) {
  return (
    <div id={id} className="mt-5 scroll-mt-6">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="mt-2 flex h-11 items-center rounded-md border border-line bg-subtle px-3 text-[15px]">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">{note}</p>
    </div>
  );
}

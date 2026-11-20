"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ImageIcon, Upload } from "lucide-react";
import { dietaryTagLabel, menuCategoryLabel, weekdayLabel, weekdayShortLabel } from "@/lib/labels";
import {
  pricedPerGuest,
  roomTypeExamples,
  tourPackageExamples,
  useVendorStore,
  weekdays,
  type DietaryTag,
  type MenuCategory,
  type MenuItem,
  type Weekday,
} from "@/store/vendor-store";
import { control, Field, inputClass, Select } from "./form-controls";
import { SetupTabs } from "./setup-tabs";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const checkboxClass = "size-4 shrink-0 accent-brand";

// /listing/products/edit?id=jollof-rice-bowl
export function EditOffering() {
  return <OfferingEditor itemId={useSearchParams().get("id") ?? ""} />;
}

export function OfferingEditor({ itemId }: { itemId: string | null }) {
  const item = useVendorStore((s) => s.menuItems.find((m) => m.id === itemId));
  const router = useRouter();
  // Bumped on Save and Cancel. Next keeps this page alive after leaving it
  // (docs: guides/preserving-ui-state), so the next visit starts from the stored values.
  const [resets, setResets] = useState(0);

  // An item added this session is gone after a reload.
  if (itemId !== null && !item) {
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
      <OfferingForm key={`${itemId}-${resets}`} item={item ?? null} onDone={done} />
    </>
  );
}

type Values = {
  name: string;
  category: MenuCategory;
  description: string;
  price: string;
  limit: string;
  branchId: string;
  days: Weekday[];
  preOrder: boolean;
  showOnMenu: boolean;
  allergens: string;
  dietary: DietaryTag[];
};

type Errors = Partial<Record<"name" | "price" | "limit" | "days", string>>;

// "6,500" → 6500
const parsePrice = (price: string) => Number(price.replace(/[,\s]/g, ""));

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.name.trim()) errors.name = "Enter the item name.";
  if (!/^\d+$/.test(v.price.replace(/[,\s]/g, "")) || parsePrice(v.price) < 1)
    errors.price = "Enter a price in whole naira, like 6,500.";
  if (!/^\d+$/.test(v.limit) || Number(v.limit) < 1) errors.limit = "Enter at least 1.";
  if (v.days.length === 0) errors.days = "Choose at least one day.";
  return errors;
}

// Same rules as the Photos tab.
const imageTypes = ["image/jpeg", "image/png"];
const maxImageSize = 10 * 1024 * 1024;

function OfferingForm({ item, onDone }: { item: MenuItem | null; onDone: () => void }) {
  const currentBranchId = useVendorStore((s) => s.session.currentBranchId);
  const branches = useVendorStore((s) => s.branches);
  const saveMenuItem = useVendorStore((s) => s.saveMenuItem);

  const [values, setValues] = useState<Values>(() => ({
    name: item?.name ?? "",
    category: item?.category ?? "main_course",
    description: item?.description ?? "",
    price: item ? item.price.toLocaleString("en-US") : "",
    limit: item ? String(item.limit) : "",
    branchId: item?.branchId ?? currentBranchId,
    days: item?.days ?? weekdays,
    preOrder: item?.preOrder ?? false,
    showOnMenu: item ? item.status === "active" : true,
    allergens: item?.allergens ?? "",
    dietary: item?.dietary ?? [],
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState(item?.photo ?? null);
  const [photoError, setPhotoError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Files picked in this draft. Save and Cancel release the ones that aren't kept.
  const created = useRef<string[]>([]);
  const releaseUnsaved = (kept?: string) =>
    created.current.filter((u) => u !== kept).forEach((u) => URL.revokeObjectURL(u));

  const perGuest = pricedPerGuest(values.category);
  const change = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));
  const set = (key: "name" | "description" | "price" | "limit" | "branchId" | "allergens") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change({ [key]: e.target.value });

  function pickPhoto(file: File) {
    if (!imageTypes.includes(file.type)) return setPhotoError("Choose a JPG or PNG file.");
    if (file.size > maxImageSize) return setPhotoError("Photos can be up to 10 MB.");
    const url = URL.createObjectURL(file);
    created.current.push(url);
    setPhoto({ fileName: file.name, fileSize: file.size, fileUrl: url });
    setPhotoError("");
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

    releaseUnsaved(photo?.fileUrl);
    saveMenuItem({
      id: item?.id ?? `item-${crypto.randomUUID()}`,
      branchId: values.branchId,
      name: values.name.trim(),
      category: values.category,
      description: values.description.trim(),
      price: parsePrice(values.price),
      limit: Number(values.limit),
      days: weekdays.filter((d) => values.days.includes(d)), // in week order
      preOrder: values.preOrder,
      status: values.showOnMenu ? "active" : "draft",
      allergens: values.allergens.trim(),
      dietary: values.dietary,
      photo,
    });
    onDone();
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6">
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_356px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section id="menu-item" className="scroll-mt-6 rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold">Menu item</h2>
            <div className="mt-5 flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="item-name" label="Item name" error={errors.name}>
                  <input {...control("item-name", errors.name)} className={inputClass} value={values.name} onChange={set("name")} />
                </Field>
                <Field id="item-category" label="Category">
                  <Select
                    id="item-category"
                    value={values.category}
                    onChange={(e) => change({ category: e.target.value as MenuCategory })}
                  >
                    {Object.entries(menuCategoryLabel).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field id="item-description" label="Description">
                <textarea
                  id="item-description"
                  rows={3}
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
                {/* NGN only, and not stored (spec, Decisions). */}
                <Field id="item-currency" label="Currency">
                  <Select id="item-currency" defaultValue="NGN">
                    <option value="NGN">NGN — Nigerian naira</option>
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
                <input id="item-allergens" className={inputClass} value={values.allergens} onChange={set("allergens")} />
              </Field>
              <fieldset>
                <legend className="sr-only">Dietary tags</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  {(Object.keys(dietaryTagLabel) as DietaryTag[]).map((tag) => (
                    <label key={tag} className="flex items-center gap-3 text-[15px]">
                      <input
                        type="checkbox"
                        className={checkboxClass}
                        checked={values.dietary.includes(tag)}
                        onChange={(e) =>
                          change({
                            dietary: e.target.checked ? [...values.dietary, tag] : values.dietary.filter((t) => t !== tag),
                          })
                        }
                      />
                      {dietaryTagLabel[tag]}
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
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- object URLs can't go through next/image
                <img src={photo.fileUrl} alt={values.name.trim() || "Item photo"} className="aspect-5/3 w-full rounded-md object-cover" />
              ) : (
                // Seeded items have no photo (spec, Decisions).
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
              onClick={() => fileInput.current?.click()}
              className={`mt-5 flex items-center gap-2 ${buttonClass}`}
            >
              <Upload className="size-4" aria-hidden />
              {photo ? "Replace photo" : "Upload photo"}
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

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            releaseUnsaved();
            onDone();
          }}
          className={buttonClass}
        >
          Cancel
        </button>
        <button type="submit" className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90">
          Save offering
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

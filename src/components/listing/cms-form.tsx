"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Upload, X } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api/client";
import {
  cmsImage,
  cmsWorlds,
  socialLinks,
  useCmsCategories,
  useCmsCities,
  useCmsCountries,
  useCmsItem,
  useDeleteCmsItem,
  useSaveCmsItem,
  type CmsInput,
  type CmsItem,
  type CmsWorld,
  type SocialLink,
} from "@/lib/api/cms";
import { useCan } from "@/lib/api/me";
import { uploadFile, UploadError } from "@/lib/upload";
import { AmountInput, control, Field, groupAmount, inputClass, Select } from "./form-controls";
import { ApplyToDays } from "./hours-editor";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const currencies = ["NGN", "USD", "GBP", "EUR"];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
type Day = (typeof days)[number];
type DayHours = { open: boolean; from: string; to: string };
const imageTypes = ["image/jpeg", "image/png"];
const maxImageSize = 10 * 1024 * 1024;

// Opening hours are stored the way borders-admin writes them: "Monday(8am-5pm)", "Friday(9:30am-11pm)".
function toAdminTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h >= 12 ? "pm" : "am"}`;
}

function fromAdminTime(text: string) {
  const match = /^(\d{1,2})(?::(\d{2}))?(am|pm)$/i.exec(text.trim());
  if (!match) return null;
  const hour = (Number(match[1]) % 12) + (match[3].toLowerCase() === "pm" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${match[2] ?? "00"}`;
}

function parseHours(saved: string[]): Record<Day, DayHours> {
  const hours = Object.fromEntries(days.map((d) => [d, { open: false, from: "09:00", to: "17:00" }])) as Record<
    Day,
    DayHours
  >;
  for (const entry of saved) {
    const match = /^(\w+)\((.+)-(.+)\)$/.exec(entry.trim());
    const day = days.find((d) => d === match?.[1]);
    const from = match && fromAdminTime(match[2]);
    const to = match && fromAdminTime(match[3]);
    if (day && from && to) hours[day] = { open: true, from, to };
  }
  return hours;
}

const toHours = (hours: Record<Day, DayHours>) =>
  days.filter((d) => hours[d].open).map((d) => `${d}(${toAdminTime(hours[d].from)}-${toAdminTime(hours[d].to)})`);

// /listing/cms/new?world=DETTY&category=<id>
export function NewCmsItem() {
  const params = useSearchParams();
  const world = cmsWorlds.find((w) => w.value === params.get("world"))?.value ?? "DETTY";
  return <CmsEditor item={null} world={world} categoryId={params.get("category") ?? ""} />;
}

// /listing/cms/edit?id=<uuid>
export function EditCmsItem() {
  const id = useSearchParams().get("id") ?? "";
  const item = useCmsItem(id);

  if (id === "" || (item.error instanceof ApiError && [400, 404].includes(item.error.status))) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Listing not found</h1>
        <p className="mt-3 text-[15px] text-muted">Check the link, or find the listing in your discovery listings.</p>
        <Link href="/listing/cms" className={`mt-6 inline-block ${buttonClass}`}>
          Back to listings
        </Link>
      </>
    );
  }
  if (item.isError) {
    return (
      <div role="alert">
        <p className="text-[15px]">{errorMessage(item.error, "We couldn't load this listing.")}</p>
        <button type="button" onClick={() => item.refetch()} className={`mt-4 ${buttonClass}`}>
          Try again
        </button>
      </div>
    );
  }
  if (!item.data) {
    return (
      <p role="status" className="text-[15px] text-muted">
        Loading the listing…
      </p>
    );
  }
  // The edit page stays mounted while ?id= changes, so a new id needs a fresh form.
  return <CmsEditor key={item.data.id} item={item.data} world={item.data.world} categoryId={item.data.categoryId ?? ""} />;
}

type Values = {
  world: CmsWorld;
  categoryId: string;
  subcategoryId: string;
  countryId: string;
  cityId: string;
  name: string;
  description: string;
  location: string;
  price: string;
  currency: string;
  phoneNumber: string;
  websiteLink: string;
  socialMedia: SocialLink[];
  hours: Record<Day, DayHours>;
  imageUrls: string[];
  status: "OPEN" | "CLOSED";
  isPublished: boolean;
};

type Errors = Partial<Record<"categoryId" | "countryId" | "name" | "description" | "location" | "price" | "phoneNumber" | "websiteLink" | "socialMedia" | "hours", string>>;

const isUrl = (text: string) => {
  try {
    return ["http:", "https:"].includes(new URL(text).protocol);
  } catch {
    return false;
  }
};

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.categoryId) errors.categoryId = "Choose a category.";
  if (!v.countryId) errors.countryId = "Choose a country.";
  if (!v.name.trim()) errors.name = "Enter the listing's name.";
  if (!v.description.trim()) errors.description = "Describe the listing.";
  if (!v.location.trim()) errors.location = "Enter the address.";
  const price = v.price.replace(/[,\s]/g, "");
  if (price && !/^\d+(\.\d{1,2})?(-\d+(\.\d{1,2})?)?$/.test(price))
    errors.price = "Enter a price like 15,000, or a range like 10,000-20,000.";
  if (v.phoneNumber && !/^[0-9+\s()-]{5,15}$/.test(v.phoneNumber.trim()))
    errors.phoneNumber = "Enter a phone number of up to 15 characters.";
  if (v.websiteLink.trim() && !isUrl(v.websiteLink.trim())) errors.websiteLink = "Enter a full link, starting https://";
  if (v.socialMedia.some((l) => !l.platform.trim() || !isUrl(l.url.trim())))
    errors.socialMedia = "Give each link a platform and a full link, starting https://";
  if (days.some((d) => v.hours[d].open && v.hours[d].to <= v.hours[d].from))
    errors.hours = "Closing must be later than opening on each open day.";
  return errors;
}

// Optional text the backend refuses when empty, so it's left out instead (an edit then keeps the saved value).
const optional = (text: string) => text.trim() || undefined;

function toInput(v: Values): CmsInput {
  return {
    categoryId: v.categoryId,
    subcategoryId: v.subcategoryId || undefined,
    name: v.name.trim(),
    description: v.description.trim(),
    imageUrls: v.imageUrls,
    price: v.price.replace(/[,\s]/g, ""),
    currency: v.currency,
    countryId: v.countryId,
    cityId: v.cityId || undefined,
    location: v.location.trim(),
    phoneNumber: optional(v.phoneNumber),
    websiteLink: optional(v.websiteLink),
    socialMedia: v.socialMedia.map((l) => ({ platform: l.platform.trim(), url: l.url.trim() })),
    operatingHours: toHours(v.hours),
    status: v.status,
    isPublished: v.isPublished,
  };
}

function CmsEditor({ item, world, categoryId }: { item: CmsItem | null; world: CmsWorld; categoryId: string }) {
  const router = useRouter();
  const can = useCan();
  const save = useSaveCmsItem();
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<Values>(() => ({
    world,
    categoryId,
    subcategoryId: item?.subcategoryId ?? "",
    countryId: item?.countryId ?? "",
    cityId: item?.cityId ?? "",
    name: item?.name ?? "",
    description: item?.description ?? "",
    location: item?.meta?.location ?? "",
    // A price an admin wrote in another shape ("Free") is shown as is rather than stripped to digits.
    price: /^[\d.,\s-]*$/.test(item?.price ?? "") ? groupAmount(item?.price ?? "", { decimals: true, range: true }) : (item?.price ?? ""),
    currency: item?.meta?.currency ?? "NGN",
    phoneNumber: item?.meta?.phoneNumber ?? "",
    websiteLink: item?.meta?.websiteLink ?? "",
    socialMedia: item ? socialLinks(item) : [],
    hours: parseHours(item?.operatingHours ?? []),
    imageUrls: item?.meta?.imageUrls ?? (item && cmsImage(item) ? [cmsImage(item)!] : []),
    status: item?.status ?? "OPEN",
    isPublished: item?.isPublished ?? true,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const categories = useCmsCategories(values.world);
  const countries = useCmsCountries(values.world);
  const cities = useCmsCities(values.countryId);
  const category = categories.data?.find((c) => c.id === values.categoryId);
  // A saved category, country or city that isn't live any more stays an option, so saving keeps it.
  const categoryOptions = withSaved(categories.data, item?.category, values.categoryId);
  const countryOptions = withSaved(countries.data, item?.country, values.countryId);
  const cityOptions = withSaved(cities.data, item?.city, values.cityId);
  const subcategoryOptions = withSaved(category?.subcategories, item?.subcategory, values.subcategoryId);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const setDay = (day: Day, patch: Partial<DayHours>) =>
    setValues((v) => ({ ...v, hours: { ...v.hours, [day]: { ...v.hours[day], ...patch } } }));

  function done() {
    router.push("/listing/cms");
  }

  async function pickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ""; // so picking the same file again still fires a change
    const rejected = picked.filter((f) => !imageTypes.includes(f.type) || f.size > maxImageSize);
    if (rejected.length) {
      return setImageError(`${rejected.map((f) => f.name).join(", ")}: choose JPEG or PNG images of 10 MB or less.`);
    }
    setImageError(null);
    setUploading(true);
    try {
      const urls = await Promise.all(picked.map((f) => uploadFile(f, { folder: "vendorCms" })));
      setValues((v) => ({ ...v, imageUrls: [...v.imageUrls, ...urls] }));
    } catch (err) {
      setImageError(err instanceof UploadError ? err.message : "The upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Once the errors have rendered.
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    save.mutate({ id: item?.id ?? null, world: values.world, input: toInput(values) }, { onSuccess: done });
  }

  const err = (key: keyof Errors) => errors[key];

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-none font-semibold">{item ? "Edit Listing" : "Add Listing"}</h1>
          <p className="mt-3 text-[15px] text-muted">{item ? item.name : "New discovery listing"}</p>
        </div>
        <Link href="/listing/cms" className={`shrink-0 ${buttonClass}`}>
          Back to listings
        </Link>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-6">
        {/* Two columns from xl: below that the hours and images need the full width. */}
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_400px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Where it appears</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <Field id="cms-world" label="World">
                  {item ? (
                    // A listing's world can't change: its category and country belong to it.
                    <p className="flex h-11 items-center rounded-md border border-line bg-subtle px-3 text-[15px]">
                      {cmsWorlds.find((w) => w.value === values.world)?.label}
                    </p>
                  ) : (
                    <Select
                      id="cms-world"
                      value={values.world}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          world: e.target.value as CmsWorld,
                          categoryId: "",
                          subcategoryId: "",
                          countryId: "",
                          cityId: "",
                        }))
                      }
                    >
                      {cmsWorlds.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field id="cms-category" label="Category" error={err("categoryId")}>
                  <Select
                    {...control("cms-category", err("categoryId"))}
                    value={values.categoryId}
                    onChange={(e) => setValues((v) => ({ ...v, categoryId: e.target.value, subcategoryId: "" }))}
                  >
                    <option value="">{categories.isPending ? "Loading…" : "Choose a category"}</option>
                    {categoryOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field id="cms-subcategory" label="Subcategory (optional)">
                  <Select
                    id="cms-subcategory"
                    value={values.subcategoryId}
                    disabled={subcategoryOptions.length === 0}
                    onChange={(e) => set("subcategoryId", e.target.value)}
                  >
                    <option value="">{subcategoryOptions.length === 0 ? "None for this category" : "None"}</option>
                    {subcategoryOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="hidden sm:block" />
                <Field id="cms-country" label="Country" error={err("countryId")}>
                  <Select
                    {...control("cms-country", err("countryId"))}
                    value={values.countryId}
                    onChange={(e) => setValues((v) => ({ ...v, countryId: e.target.value, cityId: "" }))}
                  >
                    <option value="">{countries.isPending ? "Loading…" : "Choose a country"}</option>
                    {countryOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field id="cms-city" label="City (optional)">
                  <Select
                    id="cms-city"
                    value={values.cityId}
                    disabled={!values.countryId}
                    onChange={(e) => set("cityId", e.target.value)}
                  >
                    <option value="">{values.countryId ? "Any city" : "Choose a country first"}</option>
                    {cityOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {(categories.isError || countries.isError) && (
                <p role="alert" className="mt-4 text-sm text-red-600">
                  {errorMessage(categories.error ?? countries.error, "We couldn't load the categories and countries.")}
                </p>
              )}
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Details</h2>
              <div className="mt-5 flex flex-col gap-5">
                <Field id="cms-name" label="Name" error={err("name")}>
                  <input
                    {...control("cms-name", err("name"))}
                    maxLength={200}
                    className={inputClass}
                    value={values.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                </Field>
                <Field id="cms-description" label="Description" error={err("description")}>
                  <textarea
                    {...control("cms-description", err("description"))}
                    rows={5}
                    className={textareaClass}
                    value={values.description}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </Field>
                <Field id="cms-location" label="Address" error={err("location")}>
                  <input
                    {...control("cms-location", err("location"))}
                    placeholder="For example: 12 Admiralty Way, Lekki"
                    className={inputClass}
                    value={values.location}
                    onChange={(e) => set("location", e.target.value)}
                  />
                </Field>
                <div className="grid gap-5 sm:grid-cols-[1fr_140px]">
                  <Field id="cms-price" label="Price (optional)" error={err("price")}>
                    <AmountInput
                      {...control("cms-price", err("price"))}
                      decimals
                      range
                      placeholder="15,000, or 10,000-20,000"
                      value={values.price}
                      onValueChange={(price) => set("price", price)}
                    />
                  </Field>
                  <Field id="cms-currency" label="Currency">
                    <Select id="cms-currency" value={values.currency} onChange={(e) => set("currency", e.target.value)}>
                      {(currencies.includes(values.currency) ? currencies : [values.currency, ...currencies]).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="cms-phone" label="Phone (optional)" error={err("phoneNumber")}>
                    <input
                      {...control("cms-phone", err("phoneNumber"))}
                      type="tel"
                      maxLength={15}
                      className={inputClass}
                      value={values.phoneNumber}
                      onChange={(e) => set("phoneNumber", e.target.value)}
                    />
                  </Field>
                  <Field id="cms-website" label="Website (optional)" error={err("websiteLink")}>
                    <input
                      {...control("cms-website", err("websiteLink"))}
                      type="url"
                      placeholder="https://"
                      className={inputClass}
                      value={values.websiteLink}
                      onChange={(e) => set("websiteLink", e.target.value)}
                    />
                  </Field>
                </div>
                <SocialLinks
                  links={values.socialMedia}
                  error={err("socialMedia")}
                  onChange={(links) => set("socialMedia", links)}
                />
              </div>
            </section>
          </div>

          <div className="flex flex-col gap-5">
            <section className={card}>
              <h2 className="text-lg font-semibold">Images</h2>
              {values.imageUrls.length === 0 ? (
                <p className="mt-5 text-[15px] text-muted">No images yet. The first one is the listing&apos;s cover.</p>
              ) : (
                <ul className="mt-5 grid grid-cols-3 gap-3">
                  {values.imageUrls.map((url, i) => (
                    <li key={url} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element -- images on the upload service, any host */}
                      <img src={url} alt="" className="aspect-square w-full rounded-md object-cover" />
                      {i === 0 && (
                        <span className="absolute bottom-1.5 left-1.5 rounded bg-white/90 px-1.5 text-xs font-medium">Cover</span>
                      )}
                      <button
                        type="button"
                        onClick={() => set("imageUrls", values.imageUrls.filter((u) => u !== url))}
                        className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
                      >
                        <X className="size-3.5" aria-hidden />
                        <span className="sr-only">Remove image {i + 1}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
              <input ref={fileInput} type="file" multiple accept={imageTypes.join(",")} hidden onChange={pickImages} />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInput.current?.click()}
                className={`mt-5 flex items-center gap-2 ${buttonClass}`}
              >
                <Upload className="size-4" aria-hidden />
                {uploading ? "Uploading…" : "Upload images"}
              </button>
              <p className="mt-2 text-[13px] text-muted">JPG or PNG, up to 10 MB each</p>
              {imageError && (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {imageError}
                </p>
              )}
            </section>

            <section className={card}>
              <fieldset aria-describedby={err("hours") ? "cms-hours-error" : undefined}>
                <legend className="text-lg font-semibold">Opening hours</legend>
                <ul className="mt-5 flex flex-col gap-3">
                  {days.map((day) => {
                    const h = values.hours[day];
                    return (
                      <li key={day} className="grid grid-cols-[110px_1fr] items-center gap-3 text-[15px]">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={h.open}
                            onChange={(e) => setDay(day, { open: e.target.checked })}
                            className="size-4 accent-brand"
                          />
                          {day}
                        </label>
                        {h.open ? (
                          <span className="flex items-center gap-2">
                            <input
                              type="time"
                              aria-label={`${day} opens`}
                              className={`${inputClass} h-9 min-w-0 px-2`}
                              value={h.from}
                              onChange={(e) => setDay(day, { from: e.target.value })}
                            />
                            <span aria-hidden>–</span>
                            <input
                              type="time"
                              aria-label={`${day} closes`}
                              className={`${inputClass} h-9 min-w-0 px-2`}
                              value={h.to}
                              onChange={(e) => setDay(day, { to: e.target.value })}
                            />
                          </span>
                        ) : (
                          <span className="text-muted">Closed</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {err("hours") && (
                  <p id="cms-hours-error" className="mt-3 text-sm text-red-600">
                    {err("hours")}
                  </p>
                )}
                <ApplyToDays
                  id="cms-hours"
                  days={days.map((d) => ({ key: d, label: d, short: d.slice(0, 3) }))}
                  initial={days
                    .map((d) => values.hours[d])
                    .filter((h) => h.open)
                    .map((h) => ({ opensAt: h.from, closesAt: h.to }))[0]}
                  onApply={(picked, from, to) =>
                    setValues((v) => ({
                      ...v,
                      hours: { ...v.hours, ...Object.fromEntries(picked.map((d) => [d, { open: true, from, to }])) },
                    }))
                  }
                />
              </fieldset>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">Visibility</h2>
              <div className="mt-5 flex flex-col gap-5">
                <Field id="cms-status" label="Status">
                  <Select
                    id="cms-status"
                    value={values.status}
                    onChange={(e) => set("status", e.target.value as Values["status"])}
                  >
                    <option value="OPEN">Open</option>
                    <option value="CLOSED">Closed</option>
                  </Select>
                </Field>
                <label className="flex items-center gap-2.5 text-[15px]">
                  <input
                    type="checkbox"
                    checked={values.isPublished}
                    onChange={(e) => set("isPublished", e.target.checked)}
                    className="size-4 accent-brand"
                  />
                  Published in the app
                </label>
              </div>
            </section>
          </div>
        </div>

        {save.error && (
          <p role="alert" className="mt-6 text-right text-sm text-red-600">
            {errorMessage(save.error, "We couldn't save this listing. Try again.")}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {/* Deleting needs Listing FULL: the owner. */}
          {item && can("LISTING", "FULL") && <DeleteCmsItem item={item} onDeleted={done} />}
          <button type="button" onClick={done} className={buttonClass}>
            Cancel
          </button>
          <button type="submit" disabled={uploading || save.isPending} className={primaryClass}>
            {save.isPending ? "Saving…" : "Save listing"}
          </button>
        </div>
      </form>
    </>
  );
}

// The loaded options, plus the saved one if it's no longer among them.
function withSaved(
  options: { id: string; name: string }[] | undefined,
  saved: { id: string; name: string } | null | undefined,
  value: string,
) {
  const list = options ?? [];
  return saved && saved.id === value && !list.some((o) => o.id === saved.id) ? [saved, ...list] : list;
}

function SocialLinks({
  links,
  error,
  onChange,
}: {
  links: SocialLink[];
  error?: string;
  onChange: (links: SocialLink[]) => void;
}) {
  const update = (i: number, patch: Partial<SocialLink>) =>
    onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <fieldset aria-describedby={error ? "cms-social-error" : undefined}>
      <legend className="text-sm font-medium">Social links (optional)</legend>
      {links.length > 0 && (
        <ul className="mt-2 flex flex-col gap-3">
          {links.map((link, i) => (
            <li key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[160px_1fr_auto]">
              <input
                aria-label={`Link ${i + 1} platform`}
                placeholder="Instagram"
                className={`${inputClass} col-span-2 sm:col-span-1`}
                value={link.platform}
                onChange={(e) => update(i, { platform: e.target.value })}
              />
              <input
                aria-label={`Link ${i + 1} address`}
                type="url"
                placeholder="https://"
                className={inputClass}
                value={link.url}
                onChange={(e) => update(i, { url: e.target.value })}
              />
              <button
                type="button"
                onClick={() => onChange(links.filter((_, j) => j !== i))}
                className="grid size-11 place-items-center rounded-md border border-line text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-4" aria-hidden />
                <span className="sr-only">Remove link {i + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => onChange([...links, { platform: "", url: "" }])}
        className="mt-3 flex items-center gap-1.5 text-[15px] font-medium text-brand hover:underline"
      >
        <Plus className="size-4" aria-hidden />
        Add link
      </button>
      {error && (
        <p id="cms-social-error" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function DeleteCmsItem({ item, onDeleted }: { item: CmsItem; onDeleted: () => void }) {
  const remove = useDeleteCmsItem();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`mr-auto ${dangerClass}`}>
        Delete listing
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby="delete-cms-title" className="mr-auto w-full rounded-md border border-line bg-white p-4 sm:w-auto">
      <p id="delete-cms-title" className="text-[15px] font-medium">
        Delete {item.name}?
      </p>
      <p className="mt-1 text-sm text-muted">It leaves the app. This can&apos;t be undone.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" autoFocus onClick={() => setConfirming(false)} className={buttonClass}>
          Keep listing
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
          {errorMessage(remove.error, "We couldn't delete this listing. Try again.")}
        </p>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Upload, X } from "lucide-react";
import { Failed, Group, Loaded, Split } from "@/components/parts";
import { Btn, Confirm, Empty, Page, PickOne, Status, Toggle } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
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
import { LIVE } from "@/lib/live";
import { uploadFile, UploadError } from "@/lib/upload";
import { tooSoon } from "@/lib/tooSoon";
import { AmountInput, control, Field, groupAmount, inputClass, Select } from "./form-controls";
import { ApplyToDays, badClosing } from "./hours-editor";

const currencies = ["NGN", ...(LIVE ? ["GHS", "KES", "RWF", "ZAR", "TTD", "JMD", "BBD", "XCD", "CAD"] : []), "USD", "GBP", "EUR"];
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
      <Page back={{ to: "/listing/cms", label: "City guides" }} title="Guide entry">
        <Empty mood="lost" title="We can’t find that entry" actions={<Btn to="/listing/cms">See your guide entries</Btn>}>
          It may have been deleted, or the link is old.
        </Empty>
      </Page>
    );
  }
  return (
    <Loaded query={item} what="this entry">
      {/* The edit page stays mounted while ?id= changes, so a new id needs a fresh form. */}
      {(data) => <CmsEditor key={data.id} item={data} world={data.world} categoryId={data.categoryId ?? ""} />}
    </Loaded>
  );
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
  if (!v.categoryId) errors.categoryId = "Pick a category.";
  if (!v.countryId) errors.countryId = "Pick a country.";
  if (!v.name.trim()) errors.name = "Give it a name.";
  if (!v.description.trim()) errors.description = "Say a little about it.";
  if (!v.location.trim()) errors.location = "Add the address.";
  const price = v.price.replace(/[,\s]/g, "");
  if (price && !/^\d+(\.\d{1,2})?(-\d+(\.\d{1,2})?)?$/.test(price))
    errors.price = "Write one price, like 15,000, or a range, like 10,000-20,000.";
  if (v.phoneNumber && !/^[0-9+\s()-]{5,15}$/.test(v.phoneNumber.trim()))
    errors.phoneNumber = "Check the phone number. It can be up to 15 characters.";
  if (v.websiteLink.trim() && !isUrl(v.websiteLink.trim())) errors.websiteLink = "Use the full link, starting https://";
  if (v.socialMedia.some((l) => !l.platform.trim() || !isUrl(l.url.trim())))
    errors.socialMedia = "Each one needs a name and a full link, starting https://";
  if (days.some((d) => v.hours[d].open && badClosing(v.hours[d].from, v.hours[d].to)))
    errors.hours = LIVE ? "Opening and closing can’t be the same time." : "Closing has to be later than opening.";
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

  function saved(what: string) {
    toast(what);
    done();
  }

  async function pickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ""; // so picking the same file again still fires a change
    const rejected = picked.filter((f) => !imageTypes.includes(f.type) || f.size > maxImageSize);
    if (rejected.length) {
      return setImageError(`We can’t use ${rejected.map((f) => f.name).join(", ")}. Pictures need to be JPG or PNG, up to 10 MB.`);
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
    if (tooSoon()) return;
    save.mutate({ id: item?.id ?? null, world: values.world, input: toInput(values) }, { onSuccess: () => saved("Saved") });
  }

  const err = (key: keyof Errors) => errors[key];
  const input = (key: "name" | "location" | "phoneNumber" | "websiteLink", id: string, props?: React.ComponentProps<"input">) => (
    <input {...control(id, err(key))} className={inputClass} value={values[key]} onChange={(e) => set(key, e.target.value)} {...props} />
  );
  const choices = (list: { id: string; name: string }[]) => list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);

  return (
    <Page
      title={item ? item.name : "Add to a guide"}
      intro={item ? "What people see when they open this in the app." : "Tell people what it is and where to find it. They can’t book from here."}
    >
      <form noValidate onSubmit={handleSubmit} className="grid gap-9">
        <Split
          aside={
            <>
              <Group title="Pictures" note="The first one is the cover.">
                {values.imageUrls.length > 0 && (
                  <ul className="mb-4 grid grid-cols-3 gap-3">
                    {values.imageUrls.map((url, i) => (
                      <li key={url} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element -- images on the upload service, any host */}
                        <img src={url} alt="" className="aspect-square w-full rounded-[14px] object-cover" />
                        {i === 0 && <span className="absolute bottom-2 left-2"><Status tone="info">Cover</Status></span>}
                        <button
                          type="button"
                          aria-label={`Remove picture ${i + 1}`}
                          onClick={() => set("imageUrls", values.imageUrls.filter((u) => u !== url))}
                          className="absolute top-1.5 right-1.5 grid size-11 cursor-pointer place-items-center rounded-full bg-black/60 text-white focus-visible:outline-3 focus-visible:outline-white [@media(hover:hover)]:hover:bg-black/80"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {/* Hidden; the button below opens it, so it's reachable by keyboard. */}
                <input ref={fileInput} type="file" multiple accept={imageTypes.join(",")} hidden onChange={pickImages} />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Btn small kind="soft" busy={uploading} onClick={() => fileInput.current?.click()}><Upload aria-hidden />{uploading ? "Uploading" : "Add pictures"}</Btn>
                  <p className="text-[15px] text-(--soft)">JPG or PNG, up to 10 MB each</p>
                </div>
                {imageError && <p role="alert" className="mt-2 text-sm font-semibold text-(--bad)">{imageError}</p>}
              </Group>
              <Group title="Who can see it">
                <div className="grid gap-5">
                  <Toggle title="Show it in the app" note="Turn it off while you’re still writing." on={values.isPublished} onChange={(on) => set("isPublished", on)} />
                  <PickOne
                    label="Is it open?"
                    items={[
                      { id: "OPEN", title: "Open" },
                      { id: "CLOSED", title: "Closed for now", note: "People still see it, marked as closed." },
                    ]}
                    value={values.status}
                    onPick={(status) => set("status", status as Values["status"])}
                  />
                </div>
              </Group>
            </>
          }
        >
          <Group title="Which guide">
            <div className="k-form gap-5">
              <div className="k-two">
                <Field id="cms-world" label="Guide">
                  {item ? (
                    // A listing's world can't change: its category and country belong to it.
                    <p id="cms-world" className={`${inputClass} text-(--soft)!`}>{cmsWorlds.find((w) => w.value === values.world)?.label}</p>
                  ) : (
                    <Select
                      id="cms-world"
                      value={values.world}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, world: e.target.value as CmsWorld, categoryId: "", subcategoryId: "", countryId: "", cityId: "" }))
                      }
                    >
                      {cmsWorlds.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                    </Select>
                  )}
                </Field>
                <Field id="cms-category" label="Category" error={categories.data?.length ? err("categoryId") : undefined} hint={categories.data?.length === 0 && "This guide has no categories yet. Try another guide, or ask us in Help."}>
                  <Select
                    {...control("cms-category", err("categoryId"))}
                    value={values.categoryId}
                    onChange={(e) => setValues((v) => ({ ...v, categoryId: e.target.value, subcategoryId: "" }))}
                  >
                    <option value="">{categories.isPending ? "Loading…" : "Pick one"}</option>
                    {choices(categoryOptions)}
                  </Select>
                </Field>
              </div>
              {subcategoryOptions.length > 0 && (
                <Field id="cms-subcategory" label="More exactly (optional)">
                  <Select id="cms-subcategory" value={values.subcategoryId} onChange={(e) => set("subcategoryId", e.target.value)}>
                    <option value="">Leave it general</option>
                    {choices(subcategoryOptions)}
                  </Select>
                </Field>
              )}
              <div className="k-two">
                <Field id="cms-country" label="Country" error={countries.data?.length ? err("countryId") : undefined} hint={countries.data?.length === 0 && "This guide has no countries yet. Try another guide, or ask us in Help."}>
                  <Select
                    {...control("cms-country", err("countryId"))}
                    value={values.countryId}
                    onChange={(e) => setValues((v) => ({ ...v, countryId: e.target.value, cityId: "" }))}
                  >
                    <option value="">{countries.isPending ? "Loading…" : "Pick one"}</option>
                    {choices(countryOptions)}
                  </Select>
                </Field>
                <Field id="cms-city" label="City (optional)">
                  <Select id="cms-city" value={values.cityId} disabled={!values.countryId} onChange={(e) => set("cityId", e.target.value)}>
                    <option value="">{values.countryId ? "Any city" : "Pick a country first"}</option>
                    {choices(cityOptions)}
                  </Select>
                </Field>
              </div>
              <Failed error={categories.error ?? countries.error} fallback="We couldn’t load the categories and countries." />
            </div>
          </Group>

          <Group title="What people read">
            <div className="k-form gap-5">
              <Field id="cms-name" label="Name" error={err("name")}>{input("name", "cms-name", { maxLength: 200 })}</Field>
              <Field id="cms-description" label="About it" error={err("description")}>
                <textarea
                  {...control("cms-description", err("description"))}
                  rows={5}
                  className={`${inputClass} field-sizing-content leading-relaxed`}
                  value={values.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
              <Field id="cms-location" label="Address" error={err("location")}>{input("location", "cms-location")}</Field>
              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <Field id="cms-price" label="Price (optional)" error={err("price")} hint="One price, or a range like 10,000-20,000.">
                  <AmountInput {...control("cms-price", err("price"))} decimals range value={values.price} onValueChange={(price) => set("price", price)} />
                </Field>
                <Field id="cms-currency" label="Currency">
                  <Select id="cms-currency" value={values.currency} onChange={(e) => set("currency", e.target.value)}>
                    {(currencies.includes(values.currency) ? currencies : [values.currency, ...currencies]).map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
              <div className="k-two">
                <Field id="cms-phone" label="Phone (optional)" error={err("phoneNumber")}>{input("phoneNumber", "cms-phone", { type: "tel", maxLength: 15 })}</Field>
                <Field id="cms-website" label="Website (optional)" error={err("websiteLink")}>{input("websiteLink", "cms-website", { type: "url", placeholder: "https://" })}</Field>
              </div>
              <SocialLinks links={values.socialMedia} error={err("socialMedia")} onChange={(links) => set("socialMedia", links)} />
            </div>
          </Group>

          <Group title="Opening hours">
            <fieldset aria-label="Opening hours" aria-describedby={err("hours") ? "cms-hours-error" : undefined}>
              <ul className="divide-y divide-(--line)">
                {days.map((day) => {
                  const h = values.hours[day];
                  const time = (key: "from" | "to", label: string) => (
                    <input
                      type="time"
                      aria-label={`${day} ${label}`}
                      aria-invalid={err("hours") && badClosing(h.from, h.to) ? true : undefined}
                      className={inputClass}
                      value={h[key]}
                      onChange={(e) => setDay(day, { [key]: e.target.value })}
                    />
                  );
                  return (
                    <li key={day} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                      <label className="flex min-h-11 w-36 flex-none cursor-pointer items-center gap-3 font-medium">
                        <input type="checkbox" className="size-5 shrink-0 accent-(--blue)" checked={h.open} onChange={(e) => setDay(day, { open: e.target.checked })} />
                        {day}
                      </label>
                      {h.open ? (
                        <div className="grid min-w-60 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5">
                          {time("from", "opens")}
                          <span aria-hidden className="text-(--soft)">to</span>
                          {time("to", "closes")}
                        </div>
                      ) : (
                        <span className="text-(--soft)">Closed</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {err("hours") && <p id="cms-hours-error" className="mt-2 text-sm font-semibold text-(--bad)">{err("hours")}</p>}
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
          </Group>
        </Split>

        <div className="grid gap-4 border-t border-(--line) pt-6">
          <Failed error={save.error} fallback="We couldn’t save this. Try again." />
          <div className="k-acts">
            <Btn type="submit" disabled={uploading} busy={save.isPending}>{item ? "Save changes" : "Add to the guide"}</Btn>
            <Btn kind="soft" onClick={done}>Cancel</Btn>
            {/* Deleting needs Listing FULL: the owner. */}
            {item && can("LISTING", "FULL") && <DeleteCmsItem item={item} onDeleted={() => saved("Deleted")} />}
          </div>
        </div>
      </form>
    </Page>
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
      <legend className="k-legend">Social links (optional)</legend>
      {links.length > 0 && (
        <ul className="mt-3 grid gap-3">
          {links.map((link, i) => (
            <li key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[160px_1fr_auto]">
              <input aria-label={`Link ${i + 1} name`} placeholder="Instagram" className={`${inputClass} col-span-2 sm:col-span-1`} value={link.platform} onChange={(e) => update(i, { platform: e.target.value })} />
              <input aria-label={`Link ${i + 1} address`} type="url" placeholder="https://" className={inputClass} value={link.url} onChange={(e) => update(i, { url: e.target.value })} />
              <button type="button" aria-label={`Remove link ${i + 1}`} onClick={() => onChange(links.filter((_, j) => j !== i))} className="grid size-12.5 cursor-pointer place-items-center rounded-full text-(--soft) hover:bg-(--raise) hover:text-(--text) focus-visible:outline-3 focus-visible:outline-(--ink)">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3"><Btn small kind="soft" onClick={() => onChange([...links, { platform: "", url: "" }])}><Plus aria-hidden />Add a link</Btn></div>
      {error && <p id="cms-social-error" className="mt-1.5 text-sm font-semibold text-(--bad)">{error}</p>}
    </fieldset>
  );
}

function DeleteCmsItem({ item, onDeleted }: { item: CmsItem; onDeleted: () => void }) {
  const remove = useDeleteCmsItem();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Btn kind="ghost" className="sm:ml-auto" onClick={() => setConfirming(true)}>Delete</Btn>
      <Confirm
        open={confirming}
        onClose={() => {
          setConfirming(false);
          remove.reset();
        }}
        danger
        title={`Delete ${item.name}?`}
        action="Delete it"
        busy={remove.isPending}
        onConfirm={() => remove.mutate(item.id, { onSuccess: onDeleted })}
      >
        <p>It leaves the app for good. To hide it for a while, turn off “Show it in the app” instead.</p>
        <div className="mt-3 empty:hidden"><Failed error={remove.error} fallback="We couldn’t delete it. Try again." /></div>
      </Confirm>
    </>
  );
}

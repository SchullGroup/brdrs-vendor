"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import {
  cmsImage,
  cmsWorlds,
  useCmsCategories,
  useCmsItems,
  useSaveCmsItem,
  type CmsItem,
  type CmsWorld,
} from "@/lib/api/cms";
import { useCan } from "@/lib/api/me";
import { inputClass } from "./form-controls";

const cell = "md:px-4 md:py-3.5";
const headCell = "px-4 py-3 font-normal";
// Below md each row renders as a stacked card; from md it's a normal table.
const rowClass =
  "grid grid-cols-[64px_1fr_auto] gap-x-4 gap-y-2 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const pillClass = (active: boolean) =>
  `rounded-full border px-3.5 py-1.5 text-sm ${
    active ? "border-brand bg-brand-soft font-medium text-brand" : "border-line hover:bg-subtle"
  }`;
const pageSize = 20;

// "15000" → "NGN 15,000"; "10000-20000" → "NGN 10,000–20,000"; "" → "—"
export function cmsPrice(item: CmsItem) {
  if (!item.price) return "—";
  const amount = item.price
    .split("-")
    .map((part) => (/^\d+(\.\d+)?$/.test(part) ? Number(part).toLocaleString("en-US") : part))
    .join("–");
  return item.meta?.currency ? `${item.meta.currency} ${amount}` : amount;
}

// The content borders-admin calls CMS: places and experiences in the BRDRS app's worlds.
export function CmsListings() {
  const can = useCan();
  const [world, setWorld] = useState<CmsWorld>("DETTY");
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const categories = useCmsCategories(world);
  const list = useCmsItems({ world, categoryId: categoryId || undefined, search: search.trim() || undefined, page, limit: pageSize });

  const pagination = list.data?.pagination;
  const newHref = `/listing/cms/new?world=${world}${categoryId ? `&category=${categoryId}` : ""}`;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-none font-semibold">Discovery Listings</h1>
          <p className="mt-3 text-[15px] text-muted">
            What your business shows in the BRDRS app&apos;s Detty, Mash Up and Events guides.
          </p>
        </div>
        {can("LISTING", "EDIT") && (
          <Link
            href={newHref}
            className="flex shrink-0 items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            <Plus className="size-4" aria-hidden />
            Add listing
          </Link>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="World">
        {cmsWorlds.map((w) => (
          <button
            key={w.value}
            type="button"
            aria-pressed={w.value === world}
            onClick={() => {
              setWorld(w.value);
              setCategoryId("");
              setPage(1);
            }}
            className={`rounded-md border px-4 py-2 text-[15px] ${
              w.value === world ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-white hover:bg-subtle"
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      <section className="mt-5 rounded-lg border border-line bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            <button
              type="button"
              aria-pressed={categoryId === ""}
              onClick={() => {
                setCategoryId("");
                setPage(1);
              }}
              className={pillClass(categoryId === "")}
            >
              All categories
            </button>
            {categories.data?.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={categoryId === c.id}
                onClick={() => {
                  setCategoryId(c.id);
                  setPage(1);
                }}
                className={pillClass(categoryId === c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="relative w-full shrink-0 lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="cms-search" className="sr-only">
              Search listings
            </label>
            <input
              id="cms-search"
              type="search"
              placeholder="Search listings"
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {list.isError ? (
          <div role="alert" className="mt-5 rounded-md border border-line p-4">
            <p className="text-[15px]">{errorMessage(list.error, "We couldn't load your listings.")}</p>
            <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
              Try again
            </button>
          </div>
        ) : !list.data ? (
          <p role="status" className="mt-5 text-[15px] text-muted">
            Loading your listings…
          </p>
        ) : list.data.items.length === 0 ? (
          <p className="mt-5 rounded-md border border-line p-4 text-[15px] text-muted">
            {search.trim() || categoryId ? "No listings match." : "No listings in this world yet."}
          </p>
        ) : (
          <CmsTable items={list.data.items} />
        )}

        {pagination && pagination.totalPages > 1 && (
          <nav aria-label="Listing pages" className="mt-5 flex items-center justify-end gap-3">
            <p className="text-[15px] text-muted">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={buttonClass}>
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage(page + 1)}
              className={buttonClass}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </>
  );
}

function CmsTable({ items }: { items: CmsItem[] }) {
  const canEdit = useCan()("LISTING", "EDIT");
  const save = useSaveCmsItem();

  return (
    <>
      <div className="mt-5 md:overflow-hidden md:rounded-md md:border md:border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className={headCell}>
                <span className="sr-only">Image</span>
              </th>
              <th className={headCell}>Listing</th>
              <th className={headCell}>Price</th>
              <th className={headCell}>Location</th>
              <th className={headCell}>Published</th>
              <th className={headCell}>
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {items.map((item) => {
              const image = cmsImage(item);
              const busy = save.isPending && save.variables?.id === item.id;
              return (
                <tr key={item.id} className={rowClass}>
                  <td className={`row-span-2 ${cell}`}>
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- images on the upload service, any host
                      <img src={image} alt="" className="aspect-square w-16 rounded-md object-cover" />
                    ) : (
                      <span className="block aspect-square w-16 rounded-md bg-subtle" />
                    )}
                  </td>
                  <td className={`min-w-0 ${cell}`}>
                    <span className="font-medium md:font-normal">{item.name}</span>
                    <span className="block text-sm text-muted">
                      {[item.category?.name, item.subcategory?.name].filter(Boolean).join(" · ") || "No category"}
                      {item.status === "CLOSED" && " · Closed"}
                    </span>
                  </td>
                  <td className={`text-right md:text-left ${cell}`}>{cmsPrice(item)}</td>
                  <td className={`col-span-2 ${cell}`}>
                    {[item.city?.name, item.country?.name].filter(Boolean).join(", ") || "—"}
                    {item.meta?.location && <span className="block text-sm text-muted">{item.meta.location}</span>}
                  </td>
                  <td className={`col-span-2 ${cell}`}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.isPublished}
                        disabled={!canEdit || busy}
                        onChange={(e) =>
                          save.mutate({ id: item.id, world: item.world, input: { isPublished: e.target.checked } })
                        }
                        className="size-4 accent-brand"
                      />
                      <span className={item.isPublished ? "text-success" : "text-muted"}>
                        {busy ? "Saving…" : item.isPublished ? "Published" : "Hidden"}
                      </span>
                      <span className="sr-only"> {item.name}</span>
                    </label>
                  </td>
                  <td className={`text-right md:text-left ${cell}`}>
                    <Link href={`/listing/cms/edit?id=${item.id}`} className="hover:text-brand">
                      {canEdit ? "Edit" : "View"}
                      <span className="sr-only"> {item.name}</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {save.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(save.error, "We couldn't change that listing. Try again.")}
        </p>
      )}
    </>
  );
}

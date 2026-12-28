"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Failed, Loaded, Pager } from "@/components/parts";
import { KitLink } from "@/kit/link";
import { Btn, Empty, Page, Pills, SearchBox, Status, Table } from "@/kit/kit";
import { cmsImage, cmsWorlds, useCmsCategories, useCmsItems, useSaveCmsItem, type CmsItem, type CmsWorld } from "@/lib/api/cms";
import { useCan } from "@/lib/api/me";
import { currencySign } from "@/lib/format";

const pageSize = 20;

// "15000" → "₦15,000"; "10000-20000" → "₦10,000 to ₦20,000"; "" → "No price"
function cmsPrice(item: CmsItem) {
  if (!item.price) return <span className="text-(--soft)">No price</span>;
  const sign = item.meta?.currency ? currencySign(item.meta.currency) : "";
  return item.price
    .split("-")
    .map((part) => (/^\d+(\.\d+)?$/.test(part) ? `${sign}${Number(part).toLocaleString("en-GB")}` : part))
    .join(" to ");
}

// The content borders-admin calls CMS: free entries in the BRDRS app's guides. Nothing here can be booked;
// that's /listings.
export function CmsListings() {
  const canEdit = useCan()("LISTING", "EDIT");
  const [world, setWorld] = useState<CmsWorld>("DETTY");
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const categories = useCmsCategories(world);
  const list = useCmsItems({ world, categoryId: categoryId || undefined, search: search.trim() || undefined, page, limit: pageSize });

  const newHref = `/listing/cms/new?world=${world}${categoryId ? `&category=${categoryId}` : ""}`;
  const guide = cmsWorlds.find((w) => w.value === world)?.label;

  return (
    <Page
      title="City guides"
      intro={<>Put your place in the app’s guides so people find it while they plan. To sell rooms, tables, trips or tickets, use <KitLink to="/listings" className="k-link">Listings</KitLink>.</>}
      actions={canEdit && <Btn to={newHref}><Plus aria-hidden />Add to a guide</Btn>}
    >
      <div className="grid gap-4">
        <Pills
          label="Guide"
          items={cmsWorlds.map((w) => ({ id: w.value, name: w.label }))}
          value={world}
          onPick={(id) => {
            setWorld(id as CmsWorld);
            setCategoryId("");
            setPage(1);
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-60 flex-1 sm:max-w-80">
            <SearchBox
              label="Search by name"
              value={search}
              onChange={(text) => {
                setSearch(text);
                setPage(1);
              }}
            />
          </div>
          {categories.data && categories.data.length > 0 && (
            <Pills
              label="Category"
              items={[{ id: "", name: "Everything" }, ...categories.data]}
              value={categoryId}
              onPick={(id) => {
                setCategoryId(id);
                setPage(1);
              }}
            />
          )}
        </div>
      </div>

      <Loaded query={list} what="your guide entries">
        {({ items, pagination }) =>
          items.length > 0 ? (
            <div>
              <CmsTable items={items} />
              <Pager page={page} totalPages={pagination.totalPages} onPage={setPage} label="Guide pages" />
            </div>
          ) : search.trim() || categoryId ? (
            <Empty mood="looking" title="Nothing matches">Try another name, or look at everything.</Empty>
          ) : (
            <Empty mood="travel" title={`You’re not in the ${guide} guide yet`} actions={canEdit && <Btn to={newHref}>Add to a guide</Btn>}>
              Add your place, and people can find it while they plan.
            </Empty>
          )
        }
      </Loaded>
    </Page>
  );
}

function CmsTable({ items }: { items: CmsItem[] }) {
  const canEdit = useCan()("LISTING", "EDIT");
  const save = useSaveCmsItem();

  return (
    <>
      <div className="k-card flush">
        <Table
          label="Your guide entries"
          rows={items}
          keyOf={(item) => item.id}
          columns={[
            {
              head: "Name",
              cell: (item) => {
                const image = cmsImage(item);
                return (
                  <span className="flex min-w-0 items-center gap-4">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- images on the upload service, any host
                      <img src={image} alt="" className="k-thumb" />
                    ) : (
                      <span aria-hidden className="k-thumb border-2 border-dashed border-(--line-2)" />
                    )}
                    <span className="min-w-0">
                      <b>{item.name}</b>
                      <small>{[item.category?.name, item.subcategory?.name].filter(Boolean).join(", ") || "No category"}</small>
                      {item.status === "CLOSED" && <span className="mt-1.5 block"><Status tone="warn">Shown as closed</Status></span>}
                    </span>
                  </span>
                );
              },
            },
            { head: "Price", cell: cmsPrice },
            { head: "Where", cell: (item) => <span>{[item.city?.name, item.country?.name].filter(Boolean).join(", ") || <span className="text-(--soft)">Not set</span>}{item.meta?.location && <small>{item.meta.location}</small>}</span> },
            {
              head: "In the app",
              cell: (item) => {
                const busy = save.isPending && save.variables?.id === item.id;
                return (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isPublished}
                    aria-label={`Show ${item.name} in the app`}
                    disabled={!canEdit || busy}
                    onClick={() => save.mutate({ id: item.id, world: item.world, input: { isPublished: !item.isPublished } })}
                    className="flex min-h-11 cursor-pointer items-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--ink) disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="k-sw ml-0! block"><i /></span>
                  </button>
                );
              },
            },
            { head: "", end: true, cell: (item) => <Btn small kind="soft" to={`/listing/cms/edit?id=${item.id}`}>{canEdit ? "Change" : "Look"}<span className="sr-only"> {item.name}</span></Btn> },
          ]}
        />
      </div>
      <div className="mt-3 empty:hidden"><Failed error={save.error} fallback="We couldn’t change that one. Try again." /></div>
    </>
  );
}

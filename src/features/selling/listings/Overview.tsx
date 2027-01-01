"use client";
import { useEffect, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Btn, Empty, Page, Pills, SearchBox, Select, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { Pager } from "@/components/parts";
import { useListingRows, type ListingStatusCode } from "@/lib/api/listings";
import { useCan, useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { day, longDay, money, plural, useShow } from "../lib";
import { Photo, Progress, Ready } from "../ui";
import { asListing } from "./convert";
import { changesLeft, codeOf, fromPrice, howManyMissing, kindName, placeOf, score, STATUS, STEPS, type Listing, type ListingStatus } from "./model";
import { resetListings, titleOf, useListings } from "./store";

/** Where a listing opens, and the one thing to say about it, depend on where it has got to. */
export const openTo = (l: Listing) => (l.status === "draft" ? `/listings/setup?id=${l.id}` : l.status === "changes" ? `/listings/changes?id=${l.id}` : `/listings/manage?id=${l.id}`);
function say(l: Listing) {
  if (l.status === "draft") { const n = howManyMissing(l); if (LIVE && !n) return "Ready to send."; return `Next: ${STEPS[l.kind].find((s) => s.id === l.step)?.name.toLowerCase() ?? "carry on"}. ${n ? `${plural(n, "thing")} left to add.` : "Ready to send."}`; }
  if (l.status === "changes") return `${plural(changesLeft(l), "change")} to make before it can go live.`;
  if (l.status === "removed") return "BRDRS took this down. Open it to see why.";
  if (l.status === "checking") return `Sent ${longDay(l.sentOn)}. You can still edit it.`;
  if (l.status === "paused") return l.pausedUntil ? `Hidden from travellers until ${longDay(l.pausedUntil)}.` : "Hidden from travellers until you turn it back on.";
  if (LIVE && changesLeft(l)) return `${plural(changesLeft(l), "change")} to make before your edits go live.`;
  if (l.facts?.waiting) return "Some of your edits aren’t live yet.";
  const { done, of, next } = score(l);
  return next ? `To sell better: ${next.charAt(0).toLowerCase()}${next.slice(1)}.` : done < of ? `${plural(of - done, "thing")} would help it sell better.` : "Nothing to fix. It looks great.";
}
const order: ListingStatus[] = ["changes", "draft", "checking", "live", "paused"];

function Rows({ listings }: { listings: Listing[] }) {
  const can = useCan()("LISTING", "EDIT");
  return (
    <ul className="sell-list">{listings.map((l) => {
      const { done, of } = score(l), from = fromPrice(l);
      return (
        <li key={l.id}><KitLink to={can ? openTo(l) : `/listings/manage?id=${l.id}`}>
          {l.photos[0] ? <Photo src={l.photos[0].src} /> : <span className="none">No photo yet</span>}
          <div className="what"><h2>{titleOf(l)}</h2><p>{kindName(l)}{placeOf(l) && ` in ${placeOf(l)}`}</p><p className="say">{say(l)}</p></div>
          <div className="score"><span>{done} of {of} quality checks</span><Progress done={done} of={of} label={`Quality of ${titleOf(l)}`} /></div>
          <div className="end"><Status tone={STATUS[l.status].tone}>{STATUS[l.status].name}</Status><b>{from ? `From ${money(from, codeOf(l))}` : ""}</b>{l.kind === "experience" && l.date && <small>{day(l.date)}</small>}</div>
          <ChevronRight aria-hidden className="go" />
        </KitLink></li>
      );
    })}</ul>
  );
}
const INTRO = "Everything travellers can book from you, and what each one needs next.";
const None = ({ can }: { can: boolean }) => <Page title="Listings"><Empty mood="hello" title="List your first place, plate or plan" actions={can && <Btn to="/listings/new">Add a listing</Btn>}>{can || !LIVE ? "Rooms, tables, tours, tickets, rides or things to buy. It saves as you go, so you can start now and finish later." : "Nothing is listed yet."}</Empty></Page>;
const Top = ({ can }: { can: boolean }) => <><Btn kind="soft" to="/listing">Business profile</Btn>{can && <Btn to="/listings/new"><Plus aria-hidden className="size-5" />Add a listing</Btn>}</>;

export const ListingsPage = () => (LIVE ? <LiveListings /> : <DemoListings />);

/** BRDRS counts, searches and pages through them, however many there are. */
function LiveListings() {
  const can = useCan()("LISTING", "EDIT"), { vendor, branches } = useMe(), [status, setStatus] = useState<ListingStatus | "all">("all"), [branch, setBranch] = useState(""), [find, setFind] = useState(""), [page, setPage] = useState(1);
  const q = useLater(find.trim()), rows = useListingRows({ status: status === "all" ? undefined : (status.toUpperCase() as ListingStatusCode), branchId: branch || undefined, q: q || undefined, page, limit: 20 });
  const { data } = rows, listings = data?.listings.map((r) => asListing(r, vendor.id, vendor.timezone)) ?? [], counts = data?.counts, narrowed = status !== "all" || branch !== "" || find !== "";
  const pick = (change: () => void) => { change(); setPage(1); };
  return (
    <Ready what="your listings" area="LISTING" query={rows}>
      {counts && !counts.ALL && !narrowed ? <None can={can} /> : (
        <Page title="Listings" intro={INTRO} actions={<Top can={can} />}>
          <div className="k-bar">
            <Pills label="Show" value={status} onPick={(s) => pick(() => setStatus(s))} items={[{ id: "all", name: `All ${counts?.ALL ?? ""}` }, ...[...order, "removed" as const].flatMap((s) => { const n = counts?.[s.toUpperCase() as ListingStatusCode] ?? 0; return n || s === status ? [{ id: s, name: `${STATUS[s].name} ${n}` }] : []; })]} />
            {((counts?.ALL ?? 0) > 5 || find !== "") && <SearchBox label="Find a listing" value={find} onChange={(v) => pick(() => setFind(v))} />}
            {branches.length > 1 && <Select label="Branch" value={branch} onChange={(e) => pick(() => setBranch(e.target.value))}><option value="">Every branch</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>}
          </div>
          {listings.length ? <Rows listings={listings} /> : <Empty title="No listings match" actions={<Btn kind="soft" onClick={() => pick(() => { setStatus("all"); setFind(""); setBranch(""); })}>Show all listings</Btn>}>Try another word, or show everything.</Empty>}
          <Pager label="Listing pages" page={page} totalPages={data?.pagination.totalPages ?? 1} onPage={(p) => { setPage(p); scrollTo({ top: 0 }); }} />
        </Page>
      )}
    </Ready>
  );
}
/** What was typed, once they've stopped for a moment. */
function useLater(text: string) {
  const [later, setLater] = useState(text);
  useEffect(() => { const t = setTimeout(() => setLater(text), 300); return () => clearTimeout(t); }, [text]);
  return later;
}

function DemoListings() {
  const show = useShow(), can = useCan()("LISTING", "EDIT"), all = useListings(), [filter, setFilter] = useState<ListingStatus | "all">("all"), [find, setFind] = useState("");
  useEffect(() => { if (show === "fresh") resetListings(); }, [show]);
  const listings = show === "empty" ? [] : all;
  const seen = listings.filter((l) => (filter === "all" || l.status === filter) && `${titleOf(l)} ${kindName(l)} ${placeOf(l)}`.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  if (!listings.length) return <Ready what="your listings" area="LISTING"><None can={can} /></Ready>;
  return (
    <Ready what="your listings" area="LISTING">
      <Page title="Listings" intro={INTRO} actions={<Top can={can} />}>
        <div className="k-bar">
          <Pills label="Show" value={filter} onPick={setFilter} items={[{ id: "all", name: `All ${listings.length}` }, ...order.filter((s) => listings.some((l) => l.status === s)).map((s) => ({ id: s, name: `${STATUS[s].name} ${listings.filter((l) => l.status === s).length}` }))]} />
          {listings.length > 5 && <SearchBox label="Find a listing" value={find} onChange={setFind} />}
        </div>
        {seen.length ? (
          <Rows listings={seen} />
        ) : <Empty title="No listings match" actions={<Btn kind="soft" onClick={() => { setFilter("all"); setFind(""); }}>Show all listings</Btn>}>Try another word, or show everything.</Empty>}
      </Page>
    </Ready>
  );
}

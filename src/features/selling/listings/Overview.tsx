"use client";
import { useEffect, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Btn, Empty, Page, Pills, SearchBox, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { useCan } from "@/lib/api/me";
import { day, longDay, money, plural, useShow } from "../lib";
import { Photo, Progress, Ready } from "../ui";
import { codeOf, fromPrice, kindName, placeOf, problems, quality, STATUS, STEPS, type Listing, type ListingStatus } from "./model";
import { resetListings, titleOf, useListings } from "./store";

/** Where a listing opens, and the one thing to say about it, depend on where it has got to. */
export const openTo = (l: Listing) => (l.status === "draft" ? `/listings/setup?id=${l.id}` : l.status === "changes" ? `/listings/changes?id=${l.id}` : `/listings/manage?id=${l.id}`);
function say(l: Listing) {
  if (l.status === "draft") { const n = problems(l).length; return `Next: ${STEPS[l.kind].find((s) => s.id === l.step)?.name.toLowerCase() ?? "carry on"}. ${n ? `${plural(n, "thing")} left to add.` : "Ready to send."}`; }
  if (l.status === "changes") return `${plural(l.changes.filter((c) => !c.done).length, "change")} to make before it can go live.`;
  if (l.status === "checking") return `Sent ${longDay(l.sentOn)}. You can still edit it.`;
  if (l.status === "paused") return l.pausedUntil ? `Hidden from travellers until ${longDay(l.pausedUntil)}.` : "Hidden from travellers until you turn it back on.";
  const todo = quality(l).filter((q) => !q.done);
  return todo.length ? `To sell better: ${todo[0].title.charAt(0).toLowerCase()}${todo[0].title.slice(1)}.` : "Nothing to fix. It looks great.";
}
const order: ListingStatus[] = ["changes", "draft", "checking", "live", "paused"];

export function ListingsPage() {
  const show = useShow(), can = useCan()("LISTING", "EDIT"), all = useListings(), [filter, setFilter] = useState<ListingStatus | "all">("all"), [find, setFind] = useState("");
  useEffect(() => { if (show === "fresh") resetListings(); }, [show]);
  const listings = show === "empty" ? [] : all;
  const seen = listings.filter((l) => (filter === "all" || l.status === filter) && `${titleOf(l)} ${kindName(l)} ${placeOf(l)}`.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  if (!listings.length) return (
    <Ready what="your listings" area="LISTING"><Page title="Listings"><Empty mood="hello" title="List your first place, plate or plan" actions={can && <Btn to="/listings/new">Add a listing</Btn>}>Rooms, tables, tours, tickets, rides or things to buy. It saves as you go, so you can start now and finish later.</Empty></Page></Ready>
  );
  return (
    <Ready what="your listings" area="LISTING">
      <Page title="Listings" intro="Everything travellers can book from you, and what each one needs next." actions={<><Btn kind="soft" to="/listing">Business profile</Btn>{can && <Btn to="/listings/new"><Plus aria-hidden className="size-5" />Add a listing</Btn>}</>}>
        <div className="k-bar">
          <Pills label="Show" value={filter} onPick={setFilter} items={[{ id: "all", name: `All ${listings.length}` }, ...order.filter((s) => listings.some((l) => l.status === s)).map((s) => ({ id: s, name: `${STATUS[s].name} ${listings.filter((l) => l.status === s).length}` }))]} />
          {listings.length > 5 && <SearchBox label="Find a listing" value={find} onChange={setFind} />}
        </div>
        {seen.length ? (
          <ul className="sell-list">{seen.map((l) => {
            const q = quality(l), done = q.filter((x) => x.done).length, from = fromPrice(l);
            return (
              <li key={l.id}><KitLink to={can ? openTo(l) : `/listings/manage?id=${l.id}`}>
                {l.photos[0] ? <Photo src={l.photos[0].src} /> : <span className="none">No photo yet</span>}
                <div className="what"><h2>{titleOf(l)}</h2><p>{kindName(l)}{placeOf(l) && ` in ${placeOf(l)}`}</p><p className="say">{say(l)}</p></div>
                <div className="score"><span>{done} of {q.length} quality checks</span><Progress done={done} of={q.length} label={`Quality of ${titleOf(l)}`} /></div>
                <div className="end"><Status tone={STATUS[l.status].tone}>{STATUS[l.status].name}</Status><b>{from ? `From ${money(from, codeOf(l))}` : ""}</b>{l.kind === "experience" && l.date && <small>{day(l.date)}</small>}</div>
                <ChevronRight aria-hidden className="go" />
              </KitLink></li>
            );
          })}</ul>
        ) : <Empty title="No listings match" actions={<Btn kind="soft" onClick={() => { setFilter("all"); setFind(""); }}>Show all listings</Btn>}>Try another word, or show everything.</Empty>}
      </Page>
    </Ready>
  );
}

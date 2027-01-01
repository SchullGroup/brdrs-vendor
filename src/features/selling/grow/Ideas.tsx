"use client";
import { X } from "lucide-react";
import { Btn, Empty, Page } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useReviews } from "@/lib/api/insights";
import { useListingRows } from "@/lib/api/listings";
import { useCan, useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { tap } from "@/lib/saving";
import { useFeeds } from "../listings/calendar-store";
import { quality } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { countryOf, nightsBetween, plural, TODAY, useShow } from "../lib";
import { Group, Photo, Ready } from "../ui";
import { useHidden, usePromos } from "./store";

interface Idea { id: string; title: string; why: string; go: { to: string; label: string } }
/* A sample for the demo's hotel, with made-up figures. BRDRS doesn't say yet what travellers looked for and didn't book. */
const SAMPLE: Idea = { id: "nights", title: "Weekends fill up. Your Thursdays don’t.", why: "38 people looked at Hotel Marbella for a January weekend this week. An offer on longer stays could bring some of them a night earlier.", go: { to: "/grow/promotions/new?kind=long", label: "Set up longer stays" } };

/** What this business could do next, worked out from its own listings, calendars, promotions and reviews. */
function useIdeas(): Idea[] {
  const vendor = useMe().vendor.id, can = useCan(), listings = useListings(), { promos } = usePromos(), live = listings.filter((l) => l.status === "live"), stay = live.find((l) => l.kind === "stay"), feeds = useFeeds(stay?.id ?? "");
  const waiting = useReviews({ filter: "needs-response", page: 1, limit: 1 }).data?.responseStatus.awaitingReply ?? 0, broken = feeds.find((f) => f.state === "failed");
  const ideas: (Idea | false | undefined)[] = [!LIVE && vendor === "v-1" && SAMPLE];
  if (broken && stay) ideas.push({ id: `feed-${broken.id}`, title: `${broken.from} has stopped syncing`, why: "Until it’s fixed, someone could book the same room twice.", go: { to: `/listings/calendar?id=${stay.id}`, label: "Fix the link" } });
  if (waiting) ideas.push({ id: `reply-${waiting}`, title: waiting === 1 ? "Reply to your latest review" : `Reply to ${plural(waiting, "review")}`, why: "New guests read the replies as closely as the reviews.", go: { to: "/reputation?show=waiting", label: waiting === 1 ? "Reply" : "Reply to them" } });
  for (const l of live) {
    const todo = quality(l).find((q) => !q.done && q.id !== "ready");
    if (todo) ideas.push({ id: `${l.id}-${todo.id}`, title: `${titleOf(l)}: ${todo.title.charAt(0).toLowerCase()}${todo.title.slice(1)}`, why: todo.note, go: { to: `/listings/setup?id=${l.id}&step=${todo.step}`, label: "Improve it" } });
  }
  if (stay && !feeds.length) ideas.push({ id: `cal-${stay.id}`, title: "Connect your other calendars", why: "If you sell this place anywhere else, dates booked there can close here by themselves.", go: { to: `/listings/calendar?id=${stay.id}&show=connect`, label: "Connect a calendar" } });
  const next = live[0] && countryOf(live[0].country).seasons.filter((s) => s.from > TODAY).sort((a, b) => a.from.localeCompare(b.from))[0];
  if (next && !promos.some((p) => p.kind === "early" && p.state !== "ended")) ideas.push({ id: `season-${next.name}`, title: `Get ready for ${next.name}`, why: `It’s ${plural(nightsBetween(TODAY, next.from), "day")} away. An early bird offer gives people a reason to choose now.`, go: { to: "/grow/promotions/new?kind=early", label: "Set up early bird" } });
  // One that is being checked needs nothing from them.
  if (!live.length && can("LISTING", "EDIT") && !listings.some((l) => l.status === "checking")) ideas.push({ id: "first", title: listings.length ? "Finish your first listing" : "Add your first listing", why: "Travellers can only find you once something of yours is live.", go: { to: listings.length ? "/listings" : "/listings/new", label: listings.length ? "Open your listings" : "Add a listing" } });
  return ideas.filter((i): i is Idea => !!i);
}
export function IdeasPage() {
  const show = useShow(), { hidden, hide: save, query } = useHidden(), rows = useListingRows(), offers = usePromos().query, all = useIdeas(), [top, ...rest] = all.filter((i) => !hidden.includes(i.id)), cover = useListings().find((l) => l.photos.length)?.photos[0].src;
  const hide = async (id: string) => { if (await tap(() => save(id, true))) toast("Idea hidden", { label: "Undo", run: () => void tap(() => save(id, false)) }); }, gone = hidden.filter((h) => all.some((i) => i.id === h));
  if (show === "empty" || !top) return <Ready what="ideas" area="LISTING" level="EDIT" query={[rows, offers, query]}><Page title="Ideas for you"><Empty mood="happy" title="You’re doing everything we’d suggest" actions={<><Btn to="/grow/promotions">See promotions</Btn>{gone.length > 0 && <Btn kind="soft" onClick={() => void tap(() => Promise.all(gone.map((h) => save(h, false))))}>Bring back hidden ideas</Btn>}</>}>New ideas appear when we notice something in your listings, bookings or reviews.</Empty></Page></Ready>;
  return (
    <Ready what="ideas" area="LISTING" level="EDIT" query={[rows, offers, query]}>
      <Page title="Ideas for you" intro="Small changes that help travellers find you and choose you.">
        <section className="sell-hero">{cover && <Photo src={cover} />}<div><h2>{top.title}</h2><p>{top.why}</p><div className="k-acts"><Btn to={top.go.to}>{top.go.label}</Btn><Btn kind="soft" onClick={() => void hide(top.id)}>Not for me</Btn></div></div></section>
        {rest.length > 0 && <Group title="Quick wins"><ul className="sell-ideas">{rest.slice(0, 6).map((i) => <li key={i.id}><div><h3>{i.title}</h3><p>{i.why}</p></div><Btn small kind="soft" to={i.go.to}>{i.go.label}</Btn><button type="button" className="sell-icon" aria-label={`Hide: ${i.title}`} onClick={() => void hide(i.id)}><X aria-hidden /></button></li>)}</ul></Group>}
      </Page>
    </Ready>
  );
}

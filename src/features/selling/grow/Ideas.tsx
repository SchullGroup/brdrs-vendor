"use client";
import { X } from "lucide-react";
import { Btn, Empty, Page } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useShow } from "../lib";
import { PICS } from "../photos";
import { Group, Photo, Ready } from "../ui";
import { hideIdea, useGrow } from "./store";

/* TODO(backend): suggestions worked out from searches, bookings and the listing itself. Figures are placeholders. */
const TOP = { id: "nights", title: "Weekends fill up. Your Thursdays don’t.", why: "38 people looked at Hotel Marbella for a January weekend this week. An offer on longer stays could bring some of them a night earlier.", go: { to: "/grow/promotions/new?kind=long", label: "Set up longer stays" } };
const IDEAS = [
  { id: "photos", title: "Add a photo of the bathroom", why: "It’s the first thing guests asked about in your messages this month.", go: { to: "/listings/setup?id=marbella&step=photos", label: "Add photos" } },
  { id: "carnival", title: "Get ready for Carnival visitors", why: "Your travellers from Trinidad tend to book early. An early bird offer gives them a reason to choose now.", go: { to: "/grow/promotions/new?kind=early", label: "Set up early bird" } },
  { id: "reply", title: "Reply to your last 4 reviews", why: "New guests read the replies as closely as the reviews.", go: { to: "/reputation?show=waiting", label: "Reply" } },
  { id: "calendar", title: "Connect your other calendars", why: "You closed 6 dates by hand this month. A connection does it for you.", go: { to: "/listings/calendar?id=marbella&show=connect", label: "Connect a calendar" } },
];
export function IdeasPage() {
  const show = useShow(), hidden = useGrow((s) => s.hidden), top = !hidden.includes(TOP.id), rest = IDEAS.filter((i) => !hidden.includes(i.id));
  const hide = (id: string) => { hideIdea(id, true); toast("Idea hidden", { label: "Undo", run: () => hideIdea(id, false) }); };
  if (show === "empty" || (!top && !rest.length)) return <Ready what="ideas"><Page title="Ideas for you"><Empty mood="happy" title="You’re doing everything we’d suggest" actions={<><Btn to="/grow/promotions">See promotions</Btn>{hidden.length > 0 && <Btn kind="soft" onClick={() => hidden.forEach((h) => hideIdea(h, false))}>Bring back hidden ideas</Btn>}</>}>New ideas appear when we notice something in your searches, bookings or reviews.</Empty></Page></Ready>;
  return (
    <Ready what="ideas">
      <Page title="Ideas for you" intro="Small changes that fit what travellers are looking for right now.">
        {top && <section className="sell-hero"><Photo src={PICS.palmPool} /><div><h2>{TOP.title}</h2><p>{TOP.why}</p><div className="k-acts"><Btn to={TOP.go.to}>{TOP.go.label}</Btn><Btn kind="soft" onClick={() => hide(TOP.id)}>Not for me</Btn></div></div></section>}
        {rest.length > 0 && <Group title="Quick wins"><ul className="sell-ideas">{rest.map((i) => <li key={i.id}><div><h3>{i.title}</h3><p>{i.why}</p></div><Btn small kind="soft" to={i.go.to}>{i.go.label}</Btn><button type="button" className="sell-icon" aria-label={`Hide: ${i.title}`} onClick={() => hide(i.id)}><X aria-hidden /></button></li>)}</ul></Group>}
      </Page>
    </Ready>
  );
}

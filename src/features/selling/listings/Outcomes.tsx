"use client";
import { useState } from "react";
import { Check, Circle } from "lucide-react";
import { Btn, Empty, Notice, Outcome, Page, Pills, TextArea, Timeline } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { toast } from "@/kit/toast";
import { longDay, plural, TODAY } from "../lib";
import { CopyBox, Photo } from "../ui";
import { WithListing } from "./Frame";
import { KINDS, STEPS, type Listing } from "./model";
import { saveListing, titleOf } from "./store";
import { TravellerView } from "./Traveller";

/** The full page, as a traveller sees it on a phone or a computer. */
export const PreviewPage = () => <WithListing>{(l) => <Preview l={l} />}</WithListing>;
function Preview({ l }: { l: Listing }) {
  const [on, setOn] = useState<"computer" | "phone">("computer");
  const edit = l.status === "live" ? `/listings/manage?id=${l.id}` : `/listings/setup?id=${l.id}`;
  return (
    <Page back={{ to: edit, label: l.status === "live" ? titleOf(l) : "Back to setup" }} title="As travellers see it" intro={l.status === "live" ? "This is live now." : "Only you can see this until it’s live. Buttons don’t work here."} actions={<div className="max-md:hidden"><Pills label="Screen" value={on} onPick={setOn} items={[{ id: "computer", name: "Computer" }, { id: "phone", name: "Phone" }]} /></div>}>
      {on === "computer" ? <div className="sell-wide"><TravellerView l={l} /></div> : <div className="sell-phone mx-auto w-full"><TravellerView l={l} /></div>}
    </Page>
  );
}

export const SentPage = () => <WithListing>{(l) => <Sent l={l} />}</WithListing>;
const Sent = ({ l }: { l: Listing }) => (
  <Outcome mood="waiting" title={l.status === "live" ? "Your changes are in" : "It’s with us now"} actions={<><Btn to="/listings">See all listings</Btn><Btn kind="soft" to={`/listings/preview?id=${l.id}`}>View it</Btn></>}
    below={<Timeline items={[{ title: "Sent", note: longDay(l.sentOn || TODAY), state: "done" }, { title: "We check it", note: "Photos, prices, papers and the pin on the map. You can keep editing.", state: "now" }, { title: "We tell you", note: "By email and here: either it’s live, or exactly what to change." }]} />}>
    {l.status === "live" ? `${titleOf(l)} stays live as it was while we check the new version.` : `We check every listing before travellers see it. ${titleOf(l)} will show as “Being checked” until then.`}
  </Outcome>
);

export const LivePage = () => <WithListing>{(l) => <Live l={l} />}</WithListing>;
const FIRST: Record<Listing["kind"], string[]> = {
  stay: ["Block any nights you need for yourself", "Set your price for the next busy season", "Save a reply with directions from the airport"],
  experience: ["Check the start times for the next two weeks", "Save a reply with the meeting point", "Ask past guests for a first review"],
  restaurant: ["Close any days the kitchen is off", "Save a reply about allergies", "Ask a regular for a first review"],
  shop: ["Check your stock numbers", "Save a reply about delivery times", "Share your shop link on your own pages"],
  transport: ["Check which days your drivers are off", "Save a reply for late flights", "Ask past passengers for a first review"],
};
const Live = ({ l }: { l: Listing }) => (
  <Outcome mood="happy" title={`${titleOf(l)} is live`} actions={<><Btn to={`/listings/calendar?id=${l.id}`}>Open the calendar</Btn><Btn kind="soft" to={`/listings/manage?id=${l.id}`}>Manage listing</Btn></>}
    below={<div className="k-form"><CopyBox label="Your link to share" text={`https://example.com/listing/${l.id}`} /><h2 className="k-h2 mt-4">Before the first {KINDS[l.kind].guest[0]} arrives</h2><ul className="sell-checks">{FIRST[l.kind].map((t) => <li key={t}><Circle aria-hidden /><span><b>{t}</b></span></li>)}</ul></div>}>
    Travellers can find it and book it from today.
  </Outcome>
);

/** What BRDRS asked to be changed, ticked off one by one. */
export const ChangesPage = () => <WithListing>{(l) => <Changes l={l} />}</WithListing>;
function Changes({ l }: { l: Listing }) {
  const go = useKitGo(), left = l.changes.filter((c) => !c.done).length, [note, setNote] = useState(""), [ask, setAsk] = useState(false);
  if (!l.changes.length) return <Page back={{ to: "/listings", label: "Listings" }} title={titleOf(l)}><Empty mood="happy" title="Nothing to change" actions={<Btn to={`/listings/manage?id=${l.id}`}>Open listing</Btn>}>We haven’t asked for any changes to this listing.</Empty></Page>;
  const tick = (id: string, done: boolean) => saveListing(l.id, { changes: l.changes.map((c) => (c.id === id ? { ...c, done } : c)) });
  const send = () => { saveListing(l.id, { status: "checking", sentOn: TODAY, changes: [] }); go(`/listings/sent?id=${l.id}`); };
  return (
    <Page back={{ to: "/listings", label: "Listings" }} title={left ? `${plural(left, "change")} and you’re there` : "All done. Send it back?"} intro={`We checked ${titleOf(l)} on ${longDay(l.sentOn)}. These will help guests know what they’re booking.`}>
      <div className="sell-changes">
        {l.photos[0] && <Photo src={l.photos[0].src} />}
        <ol>{l.changes.map((c) => (
          <li key={c.id} data-done={c.done ? "" : undefined}>
            <div><h2>{c.title}</h2><p>{c.note}</p>
              <div className="k-acts"><Btn small kind={c.done ? "soft" : "white"} to={`/listings/setup?id=${l.id}&step=${c.step}`}>Go to {STEPS[l.kind].find((s) => s.id === c.step)?.name.toLowerCase()}</Btn><button type="button" className="k-pill sell-tick" aria-pressed={c.done} onClick={() => tick(c.id, !c.done)}><Check aria-hidden />{c.done ? "Done" : "Mark as done"}</button></div>
            </div>
          </li>
        ))}</ol>
      </div>
      <TextArea label="Anything to tell the checking team?" hint="Optional." value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="k-acts"><Btn disabled={left > 0} onClick={send}>Send for checking again</Btn><Btn kind="soft" onClick={() => setAsk(!ask)}>I don’t agree with this</Btn>{left > 0 && <span className="k-soft">Mark each one as done first.</span>}</div>
      {ask && <Notice title="Ask us to look again" actions={<Btn small kind="white" onClick={() => { setAsk(false); toast("Sent. We’ll reply by email."); }}>Send question</Btn>}>Tell us which change you don’t agree with and why, in the box above. The listing stays off until it’s settled.</Notice>}
    </Page>
  );
}

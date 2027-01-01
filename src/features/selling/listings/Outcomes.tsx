"use client";
import { useState } from "react";
import { Check, Circle } from "lucide-react";
import { Btn, Empty, FormAlert, Notice, Outcome, Page, Pills, TextArea, Timeline } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { toast } from "@/kit/toast";
import { useListingActions } from "@/lib/api/listings";
import { useCreateSupportRequest } from "@/lib/api/settings";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { UploadError } from "@/lib/upload";
import { longDay, plural, TODAY } from "../lib";
import { CopyBox, Photo } from "../ui";
import { WithListing } from "./Frame";
import { isOut, KINDS, STATUS, STEPS, type Listing } from "./model";
import { titleOf, useEditListing } from "./store";
import { TravellerView } from "./Traveller";

/** The full page, as a traveller sees it on a phone or a computer. */
export const PreviewPage = () => <WithListing>{(l) => <Preview l={l} />}</WithListing>;
function Preview({ l }: { l: Listing }) {
  const [on, setOn] = useState<"computer" | "phone">("computer");
  const out = LIVE ? isOut(l) : l.status === "live", edits = LIVE && out && !!l.facts?.waiting;
  const edit = out ? `/listings/manage?id=${l.id}` : `/listings/setup?id=${l.id}`;
  return (
    <Page back={{ to: edit, label: out ? titleOf(l) : "Back to setup" }} title="As travellers see it" intro={edits ? "With your new edits, which travellers can’t see yet. Buttons don’t work here." : l.status === "live" ? "This is live now." : "Only you can see this until it’s live. Buttons don’t work here."} actions={<div className="max-md:hidden"><Pills label="Screen" value={on} onPick={setOn} items={[{ id: "computer", name: "Computer" }, { id: "phone", name: "Phone" }]} /></div>}>
      {on === "computer" ? <div className="sell-wide"><TravellerView l={l} /></div> : <div className="sell-phone mx-auto w-full"><TravellerView l={l} /></div>}
    </Page>
  );
}

/** Someone can open this from an old link, after it has been checked. */
const waits = (l: Listing) => !LIVE || l.status === "checking" || !!l.facts?.waiting?.sent;
const Elsewhere = ({ l }: { l: Listing }) => <Page back={{ to: "/listings", label: "Listings" }} title={titleOf(l)}><Empty mood="looking" title={`This listing is ${l.status === "checking" ? "being checked" : l.status === "changes" ? "waiting for your changes" : STATUS[l.status].name.toLowerCase()}`} actions={<Btn to={l.status === "changes" ? `/listings/changes?id=${l.id}` : `/listings/manage?id=${l.id}`}>{l.status === "changes" ? "See the changes" : "Open listing"}</Btn>}>Open it to see where it’s got to.</Empty></Page>;
export const SentPage = () => <WithListing>{(l) => (waits(l) ? <Sent l={l} /> : l.status === "live" ? <Live l={l} /> : <Elsewhere l={l} />)}</WithListing>;
const Sent = ({ l }: { l: Listing }) => (
  <Outcome mood="waiting" title={(LIVE ? isOut(l) : l.status === "live") ? "Your changes are in" : "It’s with us now"} actions={<><Btn to="/listings">See all listings</Btn><Btn kind="soft" to={`/listings/preview?id=${l.id}`}>View it</Btn></>}
    below={<Timeline items={[{ title: "Sent", note: longDay(l.sentOn || TODAY), state: "done" }, { title: "We check it", note: "Photos, prices, papers and the pin on the map. You can keep editing.", state: "now" }, { title: "We tell you", note: "By email and here: either it’s live, or exactly what to change." }]} />}>
    {(LIVE ? isOut(l) : l.status === "live") ? `${titleOf(l)} stays live as it was while we check the new version.` : `We check every listing before travellers see it. ${titleOf(l)} will show as “Being checked” until then.`}
  </Outcome>
);

export const LivePage = () => <WithListing>{(l) => (!LIVE || l.status === "live" ? <Live l={l} /> : <Elsewhere l={l} />)}</WithListing>;
const FIRST: Record<Listing["kind"], string[]> = {
  stay: ["Block any nights you need for yourself", "Set your price for the next busy season", "Save a reply with directions from the airport"],
  experience: ["Check the start times for the next two weeks", "Save a reply with the meeting point", "Ask past guests for a first review"],
  restaurant: ["Close any days the kitchen is off", "Save a reply about allergies", "Ask a regular for a first review"],
  shop: ["Check your stock numbers", "Save a reply about delivery times", "Share your shop link on your own pages"],
  transport: ["Check which days your drivers are off", "Save a reply for late flights", "Ask past passengers for a first review"],
};
const Live = ({ l }: { l: Listing }) => (
  <Outcome mood="happy" title={`${titleOf(l)} is live`} actions={<><Btn to={`/listings/calendar?id=${l.id}`}>Open the calendar</Btn><Btn kind="soft" to={`/listings/manage?id=${l.id}`}>Manage listing</Btn></>}
    below={<div className="k-form">{(!LIVE || l.facts?.link) && <CopyBox label="Your link to share" text={LIVE ? l.facts!.link : `https://example.com/listing/${l.id}`} />}<h2 className="k-h2 mt-4">Before the first {KINDS[l.kind].guest[0]} arrives</h2><ul className="sell-checks">{FIRST[l.kind].map((t) => <li key={t}><Circle aria-hidden /><span><b>{t}</b></span></li>)}</ul></div>}>
    {LIVE && l.kind === "transport" ? "Rides aren’t on the BRDRS website yet, so travellers can’t book this one for now. It’s ready for when they can." : "Travellers can find it and book it from today."}
  </Outcome>
);

/** What BRDRS asked to be changed, ticked off one by one. */
export const ChangesPage = () => <WithListing>{(l) => <Changes l={l} />}</WithListing>;
function Changes({ l }: { l: Listing }) {
  const go = useKitGo(), left = l.changes.filter((c) => !c.done).length, [note, setNote] = useState(""), [ask, setAsk] = useState(false);
  const { save } = useEditListing(l.id), { markChange, submit } = useListingActions(), question = useCreateSupportRequest(), { busy, error, run, clear } = useSaving(), asking = useSaving(), out = LIVE && isOut(l);
  if (!l.changes.length) return <Page back={{ to: "/listings", label: "Listings" }} title={titleOf(l)}><Empty mood="happy" title="Nothing to change" actions={<Btn to={`/listings/manage?id=${l.id}`}>Open listing</Btn>}>We haven’t asked for any changes to this listing.</Empty></Page>;
  const tick = (id: string, done: boolean) => tap(() => (LIVE ? markChange(l.id, id, done) : save({ changes: l.changes.map((c) => (c.id === id ? { ...c, done } : c)) })));
  const send = async () => { if (await run(() => (LIVE ? submit(l.id, note) : save({ status: "checking", sentOn: TODAY, changes: [] })))) go(`/listings/sent?id=${l.id}`); };
  const disagree = async () => {
    if (!LIVE) { setAsk(false); return toast("Sent. We’ll reply by email."); }
    if (await asking.run(async () => {
      if (!note.trim()) throw new UploadError("Write what you don’t agree with in the box above first.");
      await question.mutateAsync({ topic: "LISTING", subject: `Changes asked for on ${titleOf(l)}`.slice(0, 120), message: note.trim() });
    }, "Sent. You’ll find our answer in Help.")) { setAsk(false); setNote(""); }
  };
  return (
    <Page back={{ to: "/listings", label: "Listings" }} title={left ? `${plural(left, "change")} and you’re there` : "All done. Send it back?"} intro={l.sentOn ? `We checked ${titleOf(l)} on ${longDay(l.sentOn)}. These will help guests know what they’re booking.` : `We checked your edits to ${titleOf(l)}. These will help guests know what they’re booking.`}>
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
      <FormAlert message={error} />
      <div className="k-acts"><Btn disabled={left > 0} busy={busy} onClick={send}>Send for checking again</Btn><Btn kind="soft" onClick={() => { asking.clear(); clear(); setAsk(!ask); }}>I don’t agree with this</Btn>{left > 0 && <span className="k-soft">Mark each one as done first.</span>}</div>
      {ask && <Notice title="Ask us to look again" actions={<Btn small kind="white" busy={asking.busy} onClick={disagree}>Send question</Btn>}>Tell us which change you don’t agree with and why, in the box above. {out ? "The listing stays live as it was until it’s settled." : "The listing stays off until it’s settled."}</Notice>}
      <FormAlert message={asking.error} />
    </Page>
  );
}

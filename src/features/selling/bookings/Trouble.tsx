"use client";
import { useState } from "react";
import { Btn, Drop, Field, Lines, Notice, Outcome, Page, PickOne, Status, TextArea, Timeline } from "@/kit/kit";
import { firstName, longDay, money, TODAY, useParam, useShow } from "../lib";
import { Ready } from "../ui";
import { TODAY_ARRIVALS } from "./store";

/** Mark someone as not having turned up. */
export function NoShowPage() {
  const asked = useParam("ref"), show = useShow();
  const [ref, setRef] = useState<string | null>(asked ?? (show ? "HM-2089" : null)), [tried, setTried] = useState<"yes" | "no" | null>(null), [done, setDone] = useState(show === "done");
  const b = TODAY_ARRIVALS.find((x) => x.ref === ref);
  if (done && b) return (
    <Ready what="bookings" area="BOOKINGS"><Outcome mood="lost" title={`${firstName(b.guest)} marked as a no-show`} actions={<><Btn to="/bookings">Back to bookings</Btn><Btn kind="soft" onClick={() => setDone(false)}>Undo</Btn></>} below={<Lines rows={[{ label: "Booking", value: b.ref }, { label: "Paid", value: money(b.paid) }, { label: "Policy", value: b.policy }]} />}>
      We’ve told them. What you keep depends on the {b.policy.toLowerCase()} policy on this booking, and shows in your earnings. They can reply if they think it’s a mistake.
    </Outcome></Ready>
  );
  return (
    <Ready what="bookings" area="BOOKINGS">
      <Page narrow back={{ to: "/bookings", label: "Bookings" }} title="Who didn’t turn up?" intro="Mark it here so the booking is closed properly and the room, table or seat can be used again.">
        <PickOne label="Booking" value={ref} onPick={setRef} items={TODAY_ARRIVALS.map((x) => ({ id: x.ref, title: x.guest, note: `${x.what}, due ${x.due}. ${x.ref}` }))} />
        {b && <><h2 className="k-h2">Did you try to reach {firstName(b.guest)}?</h2><PickOne label="Tried to reach them" cols value={tried} onPick={setTried} items={[{ id: "yes", title: "Yes, no answer" }, { id: "no", title: "Not yet" }]} /></>}
        {b && tried === "no" && <Notice tone="warn" title="Try once before you close it" actions={<Btn small kind="white" to={`/messages?with=${b.ref}`}>Message {firstName(b.guest)}</Btn>}>Flights are late and phones die. A message first avoids most arguments.</Notice>}
        <div className="k-acts"><Btn disabled={!b || tried !== "yes"} onClick={() => setDone(true)}>Mark as no-show</Btn><Btn kind="soft" to="/bookings/report">Report a guest instead</Btn></div>
      </Page>
    </Ready>
  );
}

const KINDS = [
  { id: "damage", title: "Damage or theft", note: "Something broken or missing" }, { id: "rude", title: "Abuse or threats", note: "To you, your team or other guests" }, { id: "rules", title: "Broke the house rules", note: "Parties, smoking, extra people" },
  { id: "off", title: "Asked to pay outside BRDRS", note: "Or asked for your bank details" }, { id: "fake", title: "Not who they said", note: "A different person or a false ID" }, { id: "other", title: "Something else" },
] as const;
/** Tell BRDRS about a guest. Serious, so no mascot anywhere here. */
export function ReportGuestPage() {
  const show = useShow(), asked = useParam("ref");
  const [what, setWhat] = useState<(typeof KINDS)[number]["id"] | null>(null), [text, setText] = useState(""), [ref, setRef] = useState(asked ?? ""), [day, setDay] = useState(TODAY), [tried, setTried] = useState(false), [sent, setSent] = useState(show === "sent");
  const short = text.trim().length < 20;
  if (sent) return (
    // TODO(copy): trust and safety to confirm what the guest is told, and how we reply.
    <Ready what="reports" area="BOOKINGS"><Page narrow back={{ to: "/bookings", label: "Bookings" }} title="We have your report" intro="Our trust and safety team will read it and reply by email. The guest isn’t told who reported them." actions={<Status tone="warn">Open</Status>}>
      <Timeline items={[{ title: "Report sent", note: `${longDay(TODAY)}. Reference RP-0142`, state: "done" }, { title: "We look into it", note: "We may ask you for more photos or messages.", state: "now" }, { title: "We tell you what we did", note: "By email, and in your messages." }]} />
      <Notice title="What to do now">Keep photos, receipts and messages. If you’re claiming for damage, send the costs in reply to our email.</Notice>
      <div className="k-acts"><Btn to="/bookings">Back to bookings</Btn><Btn kind="soft" onClick={() => { setSent(false); setWhat(null); setText(""); setRef(""); setTried(false); }}>Report another guest</Btn></div>
    </Page></Ready>
  );
  return (
    <Ready what="reports" area="BOOKINGS">
      <Page narrow back={{ to: "/bookings", label: "Bookings" }} title="Report a guest" intro="Tell us what happened. Only our trust and safety team reads this.">
        <Notice tone="bad" title="If anyone is in danger now, call your local emergency number first">Then come back and tell us.</Notice>
        <PickOne label="What happened" cols value={what} onPick={setWhat} items={KINDS.map((k) => ({ ...k }))} />
        <div className="k-two items-start"><Field label="Booking number" placeholder="HM-2088" value={ref} onChange={(e) => setRef(e.target.value)} hint="It’s on the booking page." error={tried && !ref.trim() ? "Add the booking number." : undefined} /><Field label="When it happened" type="date" max={TODAY} value={day} onChange={(e) => setDay(e.target.value)} /></div>
        <TextArea label="In your own words" hint="What happened, who was there and what you did about it." value={text} onChange={(e) => setText(e.target.value)} error={tried && short ? "Write at least a sentence, so we know what to look for." : undefined} />
        <Drop multiple label="Add photos, receipts or screenshots" hint="Optional. JPG, PNG or PDF." accept="image/*,.pdf" />
        {tried && !what && <Notice tone="bad" alert title="Pick what happened from the list above" />}
        <div className="k-acts"><Btn onClick={() => (what && ref.trim() && !short ? setSent(true) : setTried(true))}>Send report</Btn><Btn kind="soft" to="/bookings">Cancel</Btn></div>
      </Page>
    </Ready>
  );
}

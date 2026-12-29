"use client";
import { useState } from "react";
import { nowIn } from "@/components/bookings/booking-actions";
import { guests, nights, rooms } from "@/components/bookings/status";
import { Failed, Loaded } from "@/components/parts";
import { Btn, Drop, Empty, Field, Lines, Notice, Outcome, Page, PickOne, Status, TextArea, Timeline } from "@/kit/kit";
import { useBookingList, useMarkBooking, type BookingListItem } from "@/lib/api/bookings";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { addDays, firstName, longDay, TODAY, useParam, useShow } from "../lib";
import { Confirm, Ready } from "../ui";

/** Mark someone as not having turned up. */
export function NoShowPage() {
  const { today } = useMe(), branch = useCurrentBranch(), asked = useParam("id"), show = useShow();
  // Yesterday too: a late guest is often written off the next morning.
  const due = useBookingList({ branchId: branch?.id, from: addDays(today, -1), to: today, status: "CONFIRMED", page: 1, limit: 50 });
  return <Ready what="bookings" area="BOOKINGS" level="EDIT"><Loaded query={due} what="today’s bookings">{(data) => <NoShow due={data.bookings} asked={asked} done={show === "done"} />}</Loaded></Ready>;
}
function NoShow({ due, asked, done }: { due: BookingListItem[]; asked: string | null; done: boolean }) {
  const { today, vendor } = useMe(), [now] = useState(() => nowIn(vendor.timezone, today));
  const late = (b: BookingListItem) => now >= `${b.date} ${b.startTime}`;
  const [id, setId] = useState<string | null>(asked ?? (done ? (due[0]?.id ?? null) : null)), [tried, setTried] = useState<"yes" | "no" | null>(null), [sure, setSure] = useState(false), [marked, setMarked] = useState<BookingListItem | null>(done ? (due[0] ?? null) : null);
  const b = due.find((x) => x.id === id), mark = useMarkBooking(id ?? ""), name = b ? firstName(b.guestName) : "";
  const say = (x: BookingListItem) => `${x.stay ? `${rooms(x.stay)}, ${nights(x.stay.nights)}` : guests(x.partySize)}. ${x.reference}`;
  if (marked) return (
    <Outcome mood="lost" title={`${firstName(marked.guestName)} marked as a no-show`} actions={<><Btn to="/bookings">Back to bookings</Btn><Btn kind="soft" to={`/bookings/details?id=${marked.id}`}>View booking</Btn></>} below={<Lines rows={[{ label: "Booking", value: marked.reference }, { label: "They booked", value: marked.stay ? rooms(marked.stay) : guests(marked.partySize) }, { label: "They were due", value: `${longDay(marked.date)} at ${marked.startTime}` }]} />}>
      We’ve told them. What you keep depends on your no-show policy, and shows in your earnings. They can reply if they think it’s a mistake.
    </Outcome>
  );
  if (!due.length) return <Page title="Who didn’t turn up?" back={{ to: "/bookings", label: "Bookings" }}><Empty mood="happy" title="Nobody is missing" actions={<Btn to="/bookings">See your bookings</Btn>}>Everyone due today or yesterday is already marked. Look for older bookings by name.</Empty></Page>;
  return (
    <Page narrow back={{ to: "/bookings", label: "Bookings" }} title="Who didn’t turn up?" intro="Mark it here so the booking is closed properly and the room, table or seat can be used again.">
      <PickOne label="Booking" value={id} onPick={(x) => { setId(x); setTried(null); mark.reset(); }} items={due.map((x) => ({ id: x.id, title: x.guestName, note: `${say(x)}. ${late(x) ? `Was due ${x.date === today ? "" : `${longDay(x.date)} `}at ${x.startTime}` : `Not due until ${x.startTime}`}`, off: !late(x) }))} />
      {b && <><h2 className="k-h2">Did you try to reach {name}?</h2><PickOne label="Tried to reach them" cols value={tried} onPick={setTried} items={[{ id: "yes", title: "Yes, no answer" }, { id: "no", title: "Not yet" }]} /></>}
      {b && tried === "no" && <Notice tone="warn" title="Try once before you close it" actions={<Btn small kind="white" to={`/messages?with=${b.reference}&booking=${b.id}`}>Message {name}</Btn>}>Flights are late and phones die. A message first avoids most arguments.</Notice>}
      <Failed error={mark.error} fallback="We couldn’t update the booking. Try again." />
      <div className="k-acts"><Btn disabled={!b || tried !== "yes"} onClick={() => setSure(true)}>Mark as no-show</Btn><Btn kind="soft" to={b ? `/bookings/report?ref=${b.reference}` : "/bookings/report"}>Report a guest instead</Btn></div>
      <Confirm open={sure} onClose={() => setSure(false)} danger title={`Mark ${name} as a no-show?`} action="Mark no-show" busy={mark.isPending} onConfirm={() => mark.mutate("NO_SHOW", { onSuccess: () => setMarked(b ?? null), onSettled: () => setSure(false) })}>This closes booking {b?.reference} and can’t be undone. What you keep depends on your no-show policy.</Confirm>
    </Page>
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

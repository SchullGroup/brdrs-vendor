"use client";
import { useState } from "react";
import { useBusinessWords } from "@/components/business-words";
import { isOrder, KEEPS, nowIn, paysThem, useOrders, wasFree } from "@/components/bookings/booking-actions";
import { guests, nights, rooms } from "@/components/bookings/status";
import { Failed, Loaded } from "@/components/parts";
import { PrivateFiles, usePrivateFiles } from "@/components/settings/private-files";
import { Btn, Drop, Empty, Field, FormAlert, Lines, Notice, Outcome, Page, PickOne, Status, TextArea, Timeline } from "@/kit/kit";
import { useBookingList, useMarkBooking, type BookingDetail, type BookingListItem } from "@/lib/api/bookings";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { useCreateSupportRequest } from "@/lib/api/settings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { addDays, firstName, longDay, TODAY, useParam, useShow } from "../lib";
import { Confirm, Ready } from "../ui";

/** Mark someone as not having turned up. */
export function NoShowPage() {
  const { today } = useMe(), branch = useCurrentBranch(), asked = useParam("id"), show = useShow(), orders = useOrders();
  // Yesterday too: a late guest is often written off the next morning. An order can wait on the shelf for weeks.
  const due = useBookingList({ branchId: branch?.id, from: addDays(today, orders ? -60 : -1), to: today, status: "CONFIRMED", page: 1, limit: 50 });
  return <Ready what="bookings" area="BOOKINGS" level="EDIT" query={due}><Loaded query={due} what="today’s bookings">{(data) => <NoShow due={data.bookings} asked={asked} done={show === "done"} />}</Loaded></Ready>;
}
function NoShow({ due, asked, done }: { due: BookingListItem[]; asked: string | null; done: boolean }) {
  const { today, vendor } = useMe(), [now] = useState(() => nowIn(vendor.timezone, today));
  const { group } = useBusinessWords(), orders = useOrders(), late = (b: BookingListItem) => isOrder(b) || now >= `${b.date} ${b.startTime}`;
  const [id, setId] = useState<string | null>(asked ?? (done ? (due[0]?.id ?? null) : null)), [tried, setTried] = useState<"yes" | "no" | null>(null), [sure, setSure] = useState(false), [marked, setMarked] = useState<BookingListItem | BookingDetail | null>(done ? (due[0] ?? null) : null);
  const b = due.find((x) => x.id === id), mark = useMarkBooking(id ?? ""), name = b ? firstName(b.guestName) : "";
  const say = (x: BookingListItem) => `${x.stay ? `${rooms(x.stay)}, ${nights(x.stay.nights)}` : isOrder(x) ? "Order" : guests(x.partySize, group)}. ${x.reference}`;
  if (marked) return (
    <Outcome mood="lost" title={`${firstName(marked.guestName)} marked as a no-show`} actions={<><Btn to="/bookings">Back to bookings</Btn><Btn kind="soft" to={`/bookings/details?id=${marked.id}`}>View booking</Btn></>} below={<Lines rows={[{ label: "Booking", value: marked.reference }, ...(isOrder(marked) ? [{ label: "Ordered", value: longDay(marked.date) }] : [{ label: "They booked", value: marked.stay ? rooms(marked.stay) : guests(marked.partySize, group) }, { label: "They were due", value: `${longDay(marked.date)} at ${marked.startTime}` }])]} />}>
      {LIVE ? `We’ve told them by email and in the app, and they can reply if they think it’s a mistake.${"payment" in marked && (paysThem(marked) || wasFree(marked)) ? "" : ` ${KEEPS} It shows in your earnings.`}` : "We’ve told them. What you keep depends on your no-show policy, and shows in your earnings. They can reply if they think it’s a mistake."}
    </Outcome>
  );
  if (!due.length) return <Page title="Who didn’t turn up?" back={{ to: "/bookings", label: "Bookings" }}><Empty mood="happy" title="Nobody is missing" actions={<Btn to="/bookings">See your bookings</Btn>}>Everyone due today or yesterday is already marked. Look for older bookings by name.</Empty></Page>;
  return (
    <Page narrow back={{ to: "/bookings", label: "Bookings" }} title={orders ? "Which order wasn’t collected?" : "Who didn’t turn up?"} intro={orders ? "Mark it here so the order is closed properly." : "Mark it here so the booking is closed properly and the room, table or seat can be used again."}>
      <PickOne label="Booking" value={id} onPick={(x) => { setId(x); setTried(null); mark.reset(); }} items={due.map((x) => ({ id: x.id, title: x.guestName, note: `${say(x)}. ${isOrder(x) ? `Ordered ${longDay(x.date)}` : late(x) ? `Was due ${x.date === today ? "" : `${longDay(x.date)} `}at ${x.startTime}` : `Not due until ${x.startTime}`}`, off: !late(x) }))} />
      {b && <><h2 className="k-h2">Did you try to reach {name}?</h2><PickOne label="Tried to reach them" cols value={tried} onPick={setTried} items={[{ id: "yes", title: "Yes, no answer" }, { id: "no", title: "Not yet" }]} /></>}
      {b && tried === "no" && <Notice tone="warn" title="Try once before you close it" actions={<Btn small kind="white" to={`/messages?with=${b.reference}&booking=${b.id}`}>Message {name}</Btn>}>Flights are late and phones die. A message first avoids most arguments.</Notice>}
      <Failed error={mark.error} fallback="We couldn’t update the booking. Try again." />
      <div className="k-acts"><Btn disabled={!b || tried !== "yes"} onClick={() => setSure(true)}>Mark as no-show</Btn><Btn kind="soft" to={b ? `/bookings/report?ref=${b.reference}` : "/bookings/report"}>Report a guest instead</Btn></div>
      <Confirm open={sure} onClose={() => setSure(false)} danger title={`Mark ${name} as a no-show?`} action="Mark no-show" busy={mark.isPending} onConfirm={() => mark.mutate("NO_SHOW", { onSuccess: setMarked, onSettled: () => setSure(false) })}>This closes booking {b?.reference} and can’t be undone. {b?.type !== "GROUP" && KEEPS}</Confirm>
    </Page>
  );
}

const KINDS = [
  { id: "damage", title: "Damage or theft", note: "Something broken or missing" }, { id: "rude", title: "Abuse or threats", note: "To you, your team or other guests" }, { id: "rules", title: "Broke the house rules", note: "Parties, smoking, extra people" },
  { id: "off", title: "Asked to pay outside BRDRS", note: "Or asked for your bank details" }, { id: "fake", title: "Not who they said", note: "A different person or a false ID" }, { id: "other", title: "Something else" },
] as const;
/** Tell BRDRS about a guest. Serious, so no mascot anywhere here. */
export function ReportGuestPage() {
  const show = useShow(), asked = useParam("ref"), report = useCreateSupportRequest(), files = usePrivateFiles("vendorSupport"), { busy, error, run } = useSaving();
  const [what, setWhat] = useState<(typeof KINDS)[number]["id"] | null>(null), [text, setText] = useState(""), [ref, setRef] = useState(asked ?? ""), [day, setDay] = useState(TODAY), [tried, setTried] = useState(false), [sent, setSent] = useState<{ reference: string; id?: string } | null>(show === "sent" && !LIVE ? { reference: "RP-0142" } : null);
  const short = text.trim().length < 20;
  const send = async () => {
    const kind = KINDS.find((k) => k.id === what);
    if (!kind || !ref.trim() || short) return setTried(true);
    if (!LIVE) return setSent({ reference: "RP-0142" });
    await run(async () => setSent(await report.mutateAsync({ topic: "BOOKINGS", relatedRef: ref.trim(), subject: `Report about a guest: ${kind.title}`, message: `When it happened: ${longDay(day)}\n\n${text.trim()}`, attachments: await files.send() })));
  };
  if (sent) return (
    // TODO(copy): trust and safety to confirm what the guest is told, and how we reply.
    <Ready what="reports" area="BOOKINGS"><Page narrow back={{ to: "/bookings", label: "Bookings" }} title="We have your report" intro={LIVE ? "BRDRS will read it and reply in Support. We don’t tell the guest." : "Our trust and safety team will read it and reply by email. The guest isn’t told who reported them."} actions={<Status tone="warn">Open</Status>}>
      <Timeline items={[{ title: "Report sent", note: `${longDay(TODAY)}. Reference ${sent.reference}`, state: "done" }, { title: "We look into it", note: "We may ask you for more photos or messages.", state: "now" }, { title: "We tell you what we did", note: LIVE ? "In Support, and in your notifications." : "By email, and in your messages." }]} />
      <Notice title="What to do now">Keep photos, receipts and messages. If you’re claiming for damage, {LIVE ? "add the costs to your report in Support." : "send the costs in reply to our email."}</Notice>
      <div className="k-acts"><Btn to="/bookings">Back to bookings</Btn>{sent.id && <Btn kind="soft" to={`/settings/support?request=${sent.id}`}>See your report</Btn>}<Btn kind="soft" onClick={() => { setSent(null); setWhat(null); setText(""); setRef(""); setTried(false); files.clear(); }}>Report another guest</Btn></div>
    </Page></Ready>
  );
  return (
    <Ready what="reports" area="BOOKINGS">
      <Page narrow back={{ to: "/bookings", label: "Bookings" }} title="Report a guest" intro={LIVE ? "Tell us what happened. It goes to BRDRS, and your team can see it in Support. The guest can’t." : "Tell us what happened. Only our trust and safety team reads this."}>
        <Notice tone="bad" title="If anyone is in danger now, call your local emergency number first">Then come back and tell us.</Notice>
        <PickOne label="What happened" cols value={what} onPick={setWhat} items={KINDS.map((k) => ({ ...k }))} />
        <div className="k-two items-start"><Field label="Booking number" placeholder={LIVE ? undefined : "HM-2088"} maxLength={60} value={ref} onChange={(e) => setRef(e.target.value)} hint="It’s on the booking page." error={tried && !ref.trim() ? "Add the booking number." : undefined} /><Field label="When it happened" type="date" max={TODAY} value={day} onChange={(e) => setDay(e.target.value)} /></div>
        <TextArea label="In your own words" maxLength={3900} hint="What happened, who was there and what you did about it." value={text} onChange={(e) => setText(e.target.value)} error={tried && short ? "Write at least a sentence, so we know what to look for." : undefined} />
        {LIVE ? <PrivateFiles label="Photos, receipts or screenshots" hint="Optional. PDF, PNG or JPEG, up to 10 MB each." busy={busy} picked={files} /> : <Drop multiple label="Add photos, receipts or screenshots" hint="Optional. JPG, PNG or PDF." accept="image/*,.pdf" />}
        {tried && !what && <Notice tone="bad" alert title="Pick what happened from the list above" />}
        <FormAlert message={error} />
        <div className="k-acts"><Btn busy={busy} onClick={send}>Send report</Btn><Btn kind="soft" to="/bookings">Cancel</Btn></div>
      </Page>
    </Ready>
  );
}

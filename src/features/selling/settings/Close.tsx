"use client";
import { useState } from "react";
import { Btn, Field, Lines, Notice, Page, PickOne, Status, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { addDays, longDay, plural, TODAY, useShow } from "../lib";
import { useBookingList } from "@/lib/api/bookings";
import { useEarnings } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { sum } from "../payments/data";
import { Group, Ready, Split } from "../ui";
import { endBreak, takeBreak, useBreak } from "./store";

const WHY = [{ id: "quiet", title: "Not enough bookings" }, { id: "cost", title: "It costs too much" }, { id: "hard", title: "It’s too much work" }, { id: "shut", title: "The business is closing" }, { id: "other", title: "Something else" }] as const;
/** Pause everything, or close for good. No mascot: this is a serious page. */
export function ClosePage() {
  const show = useShow(), { vendor } = useMe(), [way, setWay] = useState<"pause" | "close" | null>(show === "close" || show === "blocked" ? "close" : null), [back, setBack] = useState(addDays(TODAY, 30)), [why, setWhy] = useState<(typeof WHY)[number]["id"] | null>(null), [typed, setTyped] = useState(""), saved = useBreak(vendor.id), done = show === "paused" || show === "closing" ? show : (saved?.state ?? null), until = saved ? saved.until : back;
  const ahead = { from: TODAY, page: 1, limit: 1 }, booked = useBookingList({ ...ahead, status: "CONFIRMED" }).data, asked = useBookingList({ ...ahead, status: "REQUESTED" }).data, earnings = useEarnings().data;
  const coming = (booked?.pagination.total ?? 0) + (asked?.pagination.total ?? 0), owed = earnings ? sum(earnings.earnings.filter((e) => e.state !== "PAID")) : 0, known = !!booked && !!asked && !!earnings, blocked = show === "blocked" || (show !== "clear" && (!known || coming > 0 || owed > 0));
  const start = (state: "paused" | "closing") => { takeBreak(vendor.id, { state, until: state === "paused" ? back : "", since: TODAY }); scrollTo({ top: 0 }); };
  if (done) return (
    <Ready what="account settings" area="ACCOUNT" level="FULL">
      <Page narrow title={done === "paused" ? `${vendor.name} is paused` : `${vendor.name} is closing`} intro={done === "paused" ? "Travellers can’t find or book your listings. Bookings you already have still go ahead." : "Your listings are hidden. We’ll send anything we owe you before the account closes."} actions={<Status tone={done === "paused" ? "warn" : "bad"}>{done === "paused" ? "Paused" : "Closing"}</Status>}>
        <Timeline items={done === "paused" ? [{ title: "Paused", note: longDay(saved?.since ?? TODAY), state: "done" }, { title: "Back on", note: until ? longDay(until) : "When you choose", state: "now" }] : [{ title: "You asked to close", note: longDay(saved?.since ?? TODAY), state: "done" }, { title: "Last payout", note: "Once every booking is settled.", state: "now" }, { title: "Account closed", note: "You can change your mind until then." }]} />
        <div className="k-acts"><Btn onClick={() => { endBreak(vendor.id); setWay(null); toast(done === "paused" ? "You’re back on BRDRS" : "Your account stays open"); }}>{done === "paused" ? "Turn back on now" : "Keep my account"}</Btn><Btn kind="soft" to="/payments/statements">Download statements</Btn></div>
      </Page>
    </Ready>
  );
  return (
    <Ready what="account settings" area="ACCOUNT" level="FULL">
      <Page title="Pause or close" intro={`This covers ${vendor.name} only. Your other businesses aren’t touched.`}>
        <Split aside={<Group title="Before you decide"><Lines rows={[{ label: "Bookings still to come", value: known ? String(coming) : "Checking…" }, { label: "Money on its way to you", value: earnings ? formatMoney(owed, earnings.currency) : "Checking…" }]} /><p className="k-soft mt-4 leading-relaxed">Only want to stop one listing? <KitLink className="sell-link" to="/listings">Pause a listing</KitLink></p></Group>}>
          <PickOne label="Pause or close" value={way} onPick={setWay} items={[{ id: "pause", title: "Pause for a while", note: "Hide everything and keep your reviews, photos and settings" }, { id: "close", title: "Close for good", note: "Take your listings down and end your account" }]} />
          {way === "pause" && <>
            <Field label="Turn back on" type="date" min={addDays(TODAY, 1)} value={back} onChange={(e) => setBack(e.target.value)} hint="We’ll do it for you on this day. Clear it to decide later." />
            <Notice title="Bookings you already have still go ahead">If you can’t host them, message each guest and cancel from the booking.</Notice>
            <div className="k-acts"><Btn disabled={!!back && back <= TODAY} onClick={() => start("paused")}>Pause {vendor.name}</Btn></div>
          </>}
          {way === "close" && blocked && <Notice tone="warn" title={coming ? `You still have ${plural(coming, "booking")} to come` : "We still owe you money"} actions={<><Btn small kind="white" to="/bookings">See bookings</Btn><Btn small kind="soft" onClick={() => setWay("pause")}>Pause instead</Btn></>}>{coming ? "Host them or cancel them first." : "It has to reach you first."} You can close as soon as the last one is finished and paid.</Notice>}
          {way === "close" && !blocked && <>
            <Group title="Why are you leaving?"><PickOne label="Why are you leaving?" value={why} onPick={setWhy} items={WHY.map((w) => ({ ...w }))} /></Group>
            {why && why !== "shut" && why !== "other" && <Notice title="Can we help first?" actions={<Btn small kind="white" to="/help/contact?topic=account">Talk to us</Btn>}>{why === "quiet" ? "The partner team can look at your listing with you." : why === "cost" ? "Tell us what doesn’t add up and we’ll go through it." : "We can help you set up calendars and saved replies, so there’s less to do."}</Notice>}
            <Notice tone="bad" title="Your listings, photos and saved replies are deleted">Reviews stay on record but no one can see them. Download your statements before you go.</Notice>
            <Field label={`Type ${vendor.name} to confirm`} value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
            <div className="k-acts"><Btn kind="danger" disabled={!why || typed.trim().toLowerCase() !== vendor.name.toLowerCase()} onClick={() => start("closing")}>Close account</Btn><Btn kind="soft" onClick={() => setWay("pause")}>Pause instead</Btn></div>
          </>}
        </Split>
      </Page>
    </Ready>
  );
}

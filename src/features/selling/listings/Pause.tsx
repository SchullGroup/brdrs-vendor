"use client";
import { useState } from "react";
import { useKitGo } from "@/kit/go";
import { Btn, Field, Lines, Outcome, Page, PickOne } from "@/kit/kit";
import { addDays, longDay, plural, TODAY, useShow } from "../lib";
import { dayOf, useDayEdits } from "./calendar-store";
import { WithListing } from "./Frame";
import { type Listing } from "./model";
import { saveListing, titleOf } from "./store";

export const PausePage = () => <WithListing level="EDIT">{(l) => <Pause key={l.id} l={l} />}</WithListing>;

function Pause({ l }: { l: Listing }) {
  const show = useShow(), edits = useDayEdits(l.id), go = useKitGo();
  const [how, setHow] = useState<"date" | "open">(l.status === "paused" && !l.pausedUntil ? "open" : "date"), [until, setUntil] = useState(l.pausedUntil || addDays(TODAY, 14)), [done, setDone] = useState(show === "done");
  const booked = Array.from({ length: 30 }, (_, i) => dayOf({ ...l, status: "live" }, addDays(TODAY, i), edits)).filter((d) => d.booked > 0).length;
  if (done) return (
    <Outcome mood="asleep" title={`${titleOf(l)} is paused`} actions={<><Btn to="/listings">See all listings</Btn><Btn kind="soft" onClick={() => { saveListing(l.id, { status: "live", pausedUntil: "" }); go(`/listings/manage?id=${l.id}`); }}>Turn it back on</Btn></>}>
      {l.pausedUntil ? `It comes back by itself on ${longDay(l.pausedUntil)}.` : "It stays hidden until you turn it back on."} Your photos, prices and reviews are all kept.
    </Outcome>
  );
  return (
    <Page narrow back={{ to: `/listings/manage?id=${l.id}`, label: titleOf(l) }} title="Pause this listing" intro="Travellers won’t see it in search and nobody new can book. Links people already have will say it’s taking a break.">
      <PickOne label="How long" value={how} onPick={setHow} items={[{ id: "date", title: "Until a date", note: "It comes back by itself" }, { id: "open", title: "Until I turn it back on", note: "Good for repairs with no end date yet" }]} />
      {how === "date" && <Field label="Back on" type="date" min={addDays(TODAY, 1)} value={until} onChange={(e) => setUntil(e.target.value)} error={until && until <= TODAY ? "Pick a day after today." : undefined} />}
      <Lines rows={[{ label: "Bookings you already have", value: booked ? `Still stand on ${plural(booked, "day")}` : "None in the next 30 days" }, { label: "Your reviews", value: "Kept" }, { label: "Paid visibility", value: "Stops while it’s paused" }]} />
      <div className="k-acts"><Btn disabled={how === "date" && until <= TODAY} onClick={() => { saveListing(l.id, { status: "paused", pausedUntil: how === "date" ? until : "" }); setDone(true); }}>Pause listing</Btn><Btn kind="soft" to={`/listings/manage?id=${l.id}`}>Keep it live</Btn></div>
      <p className="k-soft">Closing the whole business instead? <Btn small kind="ghost" className="ml-2" to="/settings/close">Pause or close your account</Btn></p>
    </Page>
  );
}

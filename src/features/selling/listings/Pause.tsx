"use client";
import { useState } from "react";
import { useKitGo } from "@/kit/go";
import { Btn, Field, FormAlert, Lines, Outcome, Page, PickOne } from "@/kit/kit";
import { useListingActions } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { addDays, longDay, plural, TODAY, useShow } from "../lib";
import { dayOf, useDayEdits } from "./calendar-store";
import { WithListing } from "./Frame";
import { isOut, type Listing } from "./model";
import { titleOf, useEditListing } from "./store";

export const PausePage = () => <WithListing level="EDIT">{(l) => <Pause key={l.id} l={l} />}</WithListing>;

function Pause({ l }: { l: Listing }) {
  const show = useShow(), edits = useDayEdits(l.id), go = useKitGo();
  const [how, setHow] = useState<"date" | "open">(l.status === "paused" && !l.pausedUntil ? "open" : "date"), [until, setUntil] = useState(l.pausedUntil || addDays(TODAY, 14)), [done, setDone] = useState(show === "done");
  const { save } = useEditListing(l.id), { pause, resume } = useListingActions(), { busy, error, run } = useSaving(), date = how === "date" ? until : "";
  const stop = async () => { if (await run(() => (LIVE ? pause(l.id, date || null) : save({ status: "paused", pausedUntil: date })))) setDone(true); };
  const back = async () => { if (await run(() => (LIVE ? resume(l.id) : save({ status: "live", pausedUntil: "" })))) go(`/listings/manage?id=${l.id}`); };
  const booked = Array.from({ length: 30 }, (_, i) => dayOf({ ...l, status: "live" }, addDays(TODAY, i), edits)).filter((d) => d.booked > 0).length;
  if (LIVE && !isOut(l)) return <Page narrow back={{ to: `/listings/manage?id=${l.id}`, label: titleOf(l) }} title="This isn’t live yet" intro="Only a live listing can be paused. Travellers can’t see this one."><div className="k-acts"><Btn to={`/listings/manage?id=${l.id}`}>Open listing</Btn></div></Page>;
  if (done) return (
    <Outcome mood="asleep" title={`${titleOf(l)} is paused`} actions={<><Btn to="/listings">See all listings</Btn><Btn kind="soft" busy={busy} onClick={back}>Turn it back on</Btn></>} below={error ? <FormAlert message={error} /> : undefined}>
      {l.pausedUntil ? `It comes back by itself on ${longDay(l.pausedUntil)}.` : "It stays hidden until you turn it back on."} Your photos, prices and reviews are all kept.
    </Outcome>
  );
  return (
    <Page narrow back={{ to: `/listings/manage?id=${l.id}`, label: titleOf(l) }} title="Pause this listing" intro="Travellers won’t see it in search and nobody new can book. Links people already have will say it’s taking a break.">
      <PickOne label="How long" value={how} onPick={setHow} items={[{ id: "date", title: "Until a date", note: "It comes back by itself" }, { id: "open", title: "Until I turn it back on", note: "Good for repairs with no end date yet" }]} />
      {how === "date" && <Field label="Back on" type="date" min={addDays(TODAY, 1)} value={until} onChange={(e) => setUntil(e.target.value)} error={until && until <= TODAY ? "Pick a day after today." : undefined} />}
      <Lines rows={[{ label: "Bookings you already have", value: LIVE && !Object.keys(edits).length ? "Still stand" : booked ? `Still stand on ${plural(booked, "day")}` : "None in the next 30 days" }, { label: "Your reviews", value: "Kept" }, ...(LIVE ? [] : [{ label: "Paid visibility", value: "Stops while it’s paused" }])]} />
      <FormAlert message={error} />
      <div className="k-acts"><Btn disabled={how === "date" && until <= TODAY} busy={busy} onClick={stop}>{LIVE && l.status === "paused" ? "Save the pause" : "Pause listing"}</Btn>{LIVE && l.status === "paused" ? <Btn kind="soft" busy={busy} onClick={back}>Turn it back on</Btn> : <Btn kind="soft" to={`/listings/manage?id=${l.id}`}>Keep it live</Btn>}</div>
      <p className="k-soft">Closing the whole business instead? <Btn small kind="ghost" className="ml-2" to="/settings/close">Pause or close your account</Btn></p>
    </Page>
  );
}

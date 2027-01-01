"use client";
import { useState } from "react";
import { CalendarHeart, Car, ChefHat, Flower2, Map as MapIcon, Sailboat } from "lucide-react";
import { Btn, Field, FormAlert, Notice, PickOne, Pills, Tabs, Toggle } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { money, plural, TODAY } from "../../lib";
import { ItemList, MoneyField, NumberField, Stepper, Words } from "../../ui";
import { codeOf, DAYS, isEvent, isOut, isTreat, type Price, type Stop } from "../model";
import { useStartListing } from "../store";
import { hours } from "../Traveller";
import { About, Ask, CountryCity, MapPin, onLeave, Part, PhotosStep, PolicyPicker, ReviewStep, type StepProps } from "./shared";

const TYPES = [
  { id: "Tour", title: "Tour", note: "You show people around, on foot or on wheels", icon: <MapIcon aria-hidden /> },
  { id: "Class", title: "Class", note: "Cooking, dance, drumming, making things", icon: <ChefHat aria-hidden /> },
  { id: "Day trip", title: "Day trip", note: "Out in the morning, back by night", icon: <Sailboat aria-hidden /> },
  { id: "Beauty and wellness", title: "Beauty and wellness", note: "Hair, make-up, massage and spa days", icon: <Flower2 aria-hidden /> },
  { id: "Event", title: "Event", note: "One date, with tickets and a door", icon: <CalendarHeart aria-hidden /> },
  { id: "Transport", title: "Transport", note: "Airport pickup, a car and driver, a boat", icon: <Car aria-hidden /> },
];

export function ExperienceStep(props: StepProps) {
  const { l, set, step } = props, code = codeOf(l), event = isEvent(l), treat = isTreat(l), go = useKitGo(), start = useStartListing(), { busy, error, run } = useSaving();
  // An event with a date, tickets and a door can't turn into something else once people can book it.
  const types = LIVE && isOut(l) ? TYPES.filter((t) => (t.id === "Event") === event && t.id !== "Transport") : TYPES;
  const ride = () => run(async () => { const id = await start("transport", { name: l.name, about: l.about }); set({ sub: "" }); go(`/listings/setup?id=${id}`); });
  switch (step) {
    case "type": return (
      <><Ask title="What are you inviting people to?">The next questions change to suit it.</Ask>
        <PickOne label="Category" items={types} value={l.sub || null} onPick={(sub) => set({ sub, ...(sub === "Event" && !l.capacity && { cutoffHours: 0 }) })} />
        {l.sub === "Transport" && <Notice title="Rides have their own, shorter setup" actions={<Btn small kind="white" busy={busy} onClick={ride}>Set up a ride instead</Btn>}>It asks about vehicles, routes and permits. We’ll bring your title and description with you.</Notice>}<FormAlert message={error} /></>
    );
    case "words": return (
      <><Ask title={event || treat ? "What’s it called?" : "Give it a title people will remember"}>{treat ? "The name over the door, or the one people book you by." : "Say what happens. “Suya and stories by the lagoon” beats “Cultural food tour”."}</Ask>
        <Field label="Title" value={l.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /><About l={l} set={set} />
        <Words label="Highlights" hint="Three or four short reasons to come." items={l.highlights} onChange={(highlights) => set({ highlights })} placeholder="Skyline at sunset" /></>
    );
    case "plan": return (
      <><Ask title={event ? "How does the night go?" : treat ? "How does a visit go?" : "What happens, and when?"}>{event ? "Doors, who’s on and when it peaks. Rough times are fine." : treat ? "From walking in to walking out, so people know how long to set aside." : "Add each stop in order. We add up the time for you."}</Ask>
        <ItemList<Stop> items={l.stops} noun={event || treat ? "part" : "stop"} onChange={(stops) => set({ stops })} make={() => ({ name: "", note: "", minutes: 60 })} missing={(s) => (s.name.trim() ? null : `Give this ${event || treat ? "part" : "stop"} a name.`)} row={(s) => ({ title: s.name, note: s.note, end: hours(s.minutes) })}
          fields={(s, put) => <><Field label="Name" value={s.name} placeholder={event ? "Doors and sunset" : treat ? "Wash and prep" : "Boat across the lagoon"} onChange={(e) => put({ name: e.target.value })} /><Field label="What happens" hint="Optional" value={s.note} onChange={(e) => put({ note: e.target.value })} /><Stepper label="How long" value={s.minutes} min={15} max={720} onChange={(m) => put({ minutes: m > s.minutes ? s.minutes + 15 : s.minutes - 15 })} say={hours} /></>} />
        {l.stops.length > 1 && <p className="k-soft">About {hours(l.stops.reduce((n, s) => n + s.minutes, 0))} in all.</p>}</>
    );
    case "meet": return (
      <><Ask title={event ? "Where is it?" : "Where do people find you?"}>{event ? "The venue, and which door to use." : treat ? "Your address, or the areas you travel to." : "Pick one spot, or collect people from where they’re staying."}</Ask>
        <CountryCity l={l} set={set} />
        {!event && <Tabs label="How people get there" value={l.meet} onPick={(meet) => set({ meet })} items={[{ id: "point", name: "They come to me" }, { id: "pickup", name: treat ? "I go to them" : "I pick them up" }]} />}
        {l.meet === "point" || event ? <><Field label={event ? "Venue and address" : treat ? "Street address" : "Meeting point address"} value={l.address} onChange={(e) => set({ address: e.target.value })} /><MapPin l={l} set={set} /><Field label="How to spot you" hint="A landmark, a colour, a gate number. Optional." value={l.meetNote} onChange={(e) => set({ meetNote: e.target.value })} /></>
          : <><Words label={treat ? "Areas you travel to" : "Pickup areas"} hint={treat ? "Neighbourhoods or hotels you’ll go to." : "Neighbourhoods or hotels you’ll collect from."} items={l.zones} onChange={(zones) => set({ zones })} ideas={l.city === "Lagos" ? ["Ikoyi", "Victoria Island", "Lekki", "Yaba"] : []} /><Field label={treat ? "What you need there" : "Pickup instructions"} hint={treat ? "A chair, a mirror, a socket. Optional." : "When the driver arrives and how long they wait."} value={l.meetNote} onChange={(e) => set({ meetNote: e.target.value })} /></>}</>
    );
    case "included": return (
      <><Ask title="What do they get for the price?">Be exact. Surprises at the end are what bad reviews are made of.</Ask>
        <Words label="Included" items={l.included} onChange={(included) => set({ included })} ideas={event ? ["Entry", "First drink", "Cloakroom"] : treat ? ["Products", "Towels", "Tea or water", "Aftercare"] : ["Lunch", "Water", "Guide", "Boat both ways", "Life jacket", "Entry tickets"]} />
        <Words label="Not included" items={l.excluded} onChange={(excluded) => set({ excluded })} ideas={event ? ["Food", "Table service"] : treat ? ["Hair extensions", "Tips"] : ["Drinks", "Tips", "Travel to the start"]} />
        <Words label="What to bring" items={l.bring} onChange={(bring) => set({ bring })} ideas={event ? ["Photo ID"] : treat ? ["A photo of the style you want", "Your own extensions"] : ["Swimwear", "Towel", "Comfortable shoes", "Sun cream", "Cash"]} /></>
    );
    case "prices": return (
      <><Ask title={event ? "What tickets are you selling?" : treat ? "What do you offer?" : "What does it cost?"}>{event ? "Name them the way you’d say them at the door. Your price before the service fee." : treat ? "Add each treatment and its price, before the service fee." : "Set a price for each age group. Your price before the service fee."}</Ask>
        <ItemList<Price> items={l.prices} noun={event ? "ticket" : treat ? "treatment" : "price"} onChange={(prices) => set({ prices })} make={() => ({ name: event || treat ? "" : l.prices.length ? "Child" : "Adult", note: event || treat ? "" : l.prices.length ? "4 to 12" : "13 and over", price: 0, count: event ? 50 : 0 })}
          missing={(p) => (!p.name.trim() ? "Give it a name." : !p.price && !p.free ? "Set a price, or make it free." : event && !p.count ? "Say how many you’re selling." : null)} row={(p) => ({ title: p.name, note: [p.note, event ? `${p.count.toLocaleString("en-GB")} for sale` : ""].filter(Boolean).join(". "), end: p.free ? "Free" : money(p.price, code) })}
          fields={(p, put) => <><Field label={event ? "Ticket name" : treat ? "Treatment" : "Who it’s for"} value={p.name} placeholder={event ? "Regular" : treat ? "Knotless braids" : "Adult"} onChange={(e) => put({ name: e.target.value })} /><Field label={event ? "What they get" : treat ? "How long, and what’s in it" : "Ages"} value={p.note} onChange={(e) => put({ note: e.target.value })} />{!p.free && <MoneyField label="Price" code={code} value={p.price} onChange={(price) => put({ price })} />}<Toggle title="Free" note={event ? "They still need a ticket" : "Babies, carers or a first visit"} on={!!p.free} onChange={(free) => put({ free, ...(free && { price: 0 }) })} />{event && <NumberField label="How many you’re selling" value={p.count} onChange={(count) => put({ count })} />}</>} />
        {!event && <Groups {...props} />}</>
    );
    case "schedule": return event ? (
      <><Ask title="When is it?">One date for now. Open more from its calendar once it’s live.</Ask>
        <Field label="Date" type="date" min={TODAY} value={l.date} onChange={(e) => set({ date: e.target.value })} /><div className="k-two items-start"><Field label="Doors open" type="time" value={l.doors} onChange={(e) => set({ doors: e.target.value })} /><Field label="Ends" type="time" value={l.ends} onChange={(e) => set({ ends: e.target.value })} /></div>
        <Part title="Who can come in"><Pills label="Age limit" value={String(l.minAge)} onPick={(n) => set({ minAge: Number(n) })} items={[{ id: "0", name: "Everyone" }, { id: "18", name: "18 and over" }, { id: "21", name: "21 and over" }, { id: "25", name: "25 and over" }]} /></Part>
        <Cutoff {...props} /></>
    ) : (
      <><Ask title="When do you run it?">You can close single days later from the calendar.</Ask>
        <Part title="Days"><Pills label="Days you run it" items={DAYS.map((d, i) => ({ id: String(i), name: d }))} value={l.days.map(String)} onPick={(d) => { const n = Number(d); set({ days: l.days.includes(n) ? l.days.filter((x) => x !== n) : [...l.days, n].sort((a, b) => a - b) }); }} /></Part>
        <Words type="time" label="Start times" items={l.times} onChange={(times) => set({ times })} />
        <Stepper label="Most people each time" value={l.capacity} max={500} onChange={(capacity) => set({ capacity })} />
        <Cutoff {...props} /></>
    );
    case "policy": return <><Ask title="What if someone can’t make it?">Pick one of the BRDRS standard policies. It’s shown before they pay.</Ask><PolicyPicker value={l.policy} onPick={(policy) => set({ policy })} /></>;
    case "photos": return <><Ask title="Show the good part">At least three. People, faces and food beat empty rooms.</Ask><PhotosStep l={l} set={set} video /></>;
    default: return <ReviewStep {...props} />;
  }
}
const Cutoff = ({ l, set }: StepProps) => <Part title="Stop taking bookings"><Pills label="Booking cut-off" value={String(l.cutoffHours)} onPick={(n) => set({ cutoffHours: Number(n) })} items={[{ id: "0", name: "When it starts" }, { id: "2", name: "2 hours before" }, { id: "24", name: "The day before" }, { id: "72", name: "3 days before" }]} /></Part>;
/** Stays open while the price is being cleared and typed again. */
function Groups({ l, set, saveNow }: StepProps) {
  const [open, setOpen] = useState(l.privatePrice > 0);
  return (
    <Part title="Private groups">
      <Toggle title="Let a group book the whole thing" note={open ? "One price, just their people" : "Good for birthdays and group trips"} on={open} onChange={(on) => { setOpen(on); set({ privatePrice: on ? (l.prices[0]?.price ?? 10000) * l.privateSize : 0 }); }} />
      {open && <div className="k-form mt-4"><div {...onLeave(saveNow)}><MoneyField label="Price for the group" code={codeOf(l)} value={l.privatePrice} onChange={(privatePrice) => set({ privatePrice }, true)} /></div><Stepper label="Up to" value={l.privateSize} min={2} max={200} onChange={(privateSize) => set({ privateSize })} say={(n) => plural(n, "person", "people")} /></div>}
    </Part>
  );
}

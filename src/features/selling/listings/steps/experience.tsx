"use client";
import { CalendarHeart, Car, ChefHat, Map as MapIcon, Sailboat } from "lucide-react";
import { Btn, Field, Notice, PickOne, Pills, Tabs, Toggle } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { money, plural } from "../../lib";
import { ItemList, MoneyField, NumberField, Stepper, Words } from "../../ui";
import { codeOf, DAYS, isEvent, type Price, type Stop } from "../model";
import { saveListing, startListing } from "../store";
import { hours } from "../Traveller";
import { About, Ask, MapPin, Part, PhotosStep, PolicyPicker, ReviewStep, type StepProps } from "./shared";

const TYPES = [
  { id: "Tour", title: "Tour", note: "You show people around, on foot or on wheels", icon: <MapIcon aria-hidden /> },
  { id: "Class", title: "Class", note: "Cooking, dance, drumming, making things", icon: <ChefHat aria-hidden /> },
  { id: "Day trip", title: "Day trip", note: "Out in the morning, back by night", icon: <Sailboat aria-hidden /> },
  { id: "Event", title: "Event", note: "One date, with tickets and a door", icon: <CalendarHeart aria-hidden /> },
  { id: "Transport", title: "Transport", note: "Airport pickup, a driver, a hire car", icon: <Car aria-hidden /> },
];

export function ExperienceStep(props: StepProps) {
  const { l, set, step } = props, code = codeOf(l), event = isEvent(l), go = useKitGo();
  switch (step) {
    case "type": return (
      <><Ask title="What are you inviting people to?">The next questions change to suit it.</Ask>
        <PickOne label="Category" items={TYPES} value={l.sub || null} onPick={(sub) => set({ sub, ...(sub === "Event" && !l.capacity && { cutoffHours: 0 }) })} />
        {l.sub === "Transport" && <Notice title="Rides have their own, shorter setup" actions={<Btn small kind="white" onClick={() => { const id = startListing("transport"); saveListing(id, { name: l.name, about: l.about }); set({ sub: "" }); go(`/listings/setup?id=${id}`); }}>Set up a ride instead</Btn>}>It asks about vehicles, routes and permits. We’ll bring your title and description with you.</Notice>}</>
    );
    case "words": return (
      <><Ask title={event ? "What’s it called?" : "Give it a title people will remember"}>Say what happens. “Suya and stories by the lagoon” beats “Cultural food tour”.</Ask>
        <Field label="Title" value={l.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /><About l={l} set={set} />
        <Words label="Highlights" hint="Three or four short reasons to come." items={l.highlights} onChange={(highlights) => set({ highlights })} placeholder="Skyline at sunset" /></>
    );
    case "plan": return (
      <><Ask title={event ? "How does the night go?" : "What happens, and when?"}>{event ? "Doors, who’s on and when it peaks. Rough times are fine." : "Add each stop in order. We add up the time for you."}</Ask>
        <ItemList<Stop> items={l.stops} noun={event ? "part" : "stop"} onChange={(stops) => set({ stops })} make={() => ({ name: "", note: "", minutes: 60 })} missing={(s) => (s.name.trim() ? null : "Give this stop a name.")} row={(s) => ({ title: s.name, note: s.note, end: hours(s.minutes) })}
          fields={(s, put) => <><Field label="Name" value={s.name} placeholder={event ? "Doors and sunset" : "Boat across the lagoon"} onChange={(e) => put({ name: e.target.value })} /><Field label="What happens" hint="Optional" value={s.note} onChange={(e) => put({ note: e.target.value })} /><Stepper label="How long" value={s.minutes} min={15} max={720} onChange={(m) => put({ minutes: m > s.minutes ? s.minutes + 15 : s.minutes - 15 })} say={hours} /></>} />
        {l.stops.length > 1 && <p className="k-soft">About {hours(l.stops.reduce((n, s) => n + s.minutes, 0))} in all.</p>}</>
    );
    case "meet": return (
      <><Ask title={event ? "Where is it?" : "Where do people find you?"}>{event ? "The venue, and which door to use." : "Pick one spot, or collect people from where they’re staying."}</Ask>
        {!event && <Tabs label="How people get there" value={l.meet} onPick={(meet) => set({ meet })} items={[{ id: "point", name: "They come to me" }, { id: "pickup", name: "I pick them up" }]} />}
        {l.meet === "point" || event ? <><Field label={event ? "Venue and address" : "Meeting point address"} value={l.address} onChange={(e) => set({ address: e.target.value })} /><MapPin l={l} set={set} /><Field label="How to spot you" hint="A landmark, a colour, a gate number. Optional." value={l.meetNote} onChange={(e) => set({ meetNote: e.target.value })} /></>
          : <><Words label="Pickup areas" hint="Neighbourhoods or hotels you’ll collect from." items={l.zones} onChange={(zones) => set({ zones })} ideas={["Ikoyi", "Victoria Island", "Lekki", "Yaba"]} placeholder="Ikoyi" /><Field label="Pickup instructions" hint="When the driver arrives and how long they wait." value={l.meetNote} onChange={(e) => set({ meetNote: e.target.value })} /></>}</>
    );
    case "included": return (
      <><Ask title="What do they get for the price?">Be exact. Surprises at the end are what bad reviews are made of.</Ask>
        <Words label="Included" items={l.included} onChange={(included) => set({ included })} ideas={event ? ["Entry", "First drink", "Cloakroom"] : ["Lunch", "Water", "Guide", "Boat both ways", "Life jacket", "Entry tickets"]} />
        <Words label="Not included" items={l.excluded} onChange={(excluded) => set({ excluded })} ideas={event ? ["Food", "Table service"] : ["Drinks", "Tips", "Travel to the start"]} />
        <Words label="What to bring" items={l.bring} onChange={(bring) => set({ bring })} ideas={event ? ["Photo ID"] : ["Swimwear", "Towel", "Comfortable shoes", "Sun cream", "Cash"]} /></>
    );
    case "prices": return (
      <><Ask title={event ? "What tickets are you selling?" : "What does it cost?"}>{event ? "Name them the way you’d say them at the door. Your price before the service fee." : "Set a price for each age group. Your price before the service fee."}</Ask>
        <ItemList<Price> items={l.prices} noun={event ? "ticket" : "price"} onChange={(prices) => set({ prices })} make={() => ({ name: event ? "" : l.prices.length ? "Child" : "Adult", note: event ? "" : l.prices.length ? "4 to 12" : "13 and over", price: 0, count: event ? 50 : 0 })}
          missing={(p) => (!p.name.trim() ? "Give it a name." : !p.price ? "Set a price." : event && !p.count ? "Say how many you’re selling." : null)} row={(p) => ({ title: p.name, note: [p.note, event ? `${p.count.toLocaleString("en-GB")} for sale` : ""].filter(Boolean).join(". "), end: money(p.price, code) })}
          fields={(p, put) => <><Field label={event ? "Ticket name" : "Who it’s for"} value={p.name} placeholder={event ? "Regular" : "Adult"} onChange={(e) => put({ name: e.target.value })} /><Field label={event ? "What they get" : "Ages"} value={p.note} onChange={(e) => put({ note: e.target.value })} /><MoneyField label="Price" code={code} value={p.price} onChange={(price) => put({ price })} />{event && <NumberField label="How many you’re selling" value={p.count} onChange={(count) => put({ count })} />}</>} />
        {!event && <Part title="Private groups"><Toggle title="Let a group book the whole thing" note={l.privatePrice ? "One price, just their people" : "Good for birthdays and group trips"} on={l.privatePrice > 0} onChange={(on) => set({ privatePrice: on ? (l.prices[0]?.price ?? 10000) * l.privateSize : 0 })} />{l.privatePrice > 0 && <div className="k-form mt-4"><MoneyField label="Price for the group" code={code} value={l.privatePrice} onChange={(privatePrice) => set({ privatePrice })} /><Stepper label="Up to" value={l.privateSize} min={2} max={200} onChange={(privateSize) => set({ privateSize })} say={(n) => plural(n, "person", "people")} /></div>}</Part>}</>
    );
    case "schedule": return event ? (
      <><Ask title="When is it?">You can add more dates once this one is live.</Ask>
        <Field label="Date" type="date" value={l.date} onChange={(e) => set({ date: e.target.value })} /><div className="k-two items-start"><Field label="Doors open" type="time" value={l.doors} onChange={(e) => set({ doors: e.target.value })} /><Field label="Ends" type="time" value={l.ends} onChange={(e) => set({ ends: e.target.value })} /></div>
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

"use client";
import { Field, Notice, Pills, Select, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { LIVE } from "@/lib/live";
import { money, plural } from "../../lib";
import { ItemList, MoneyField, NumberField, Stepper } from "../../ui";
import { codeOf, KINDS, type Dish, type Listing, type Product, type Route, type Sitting, type TableSize, type Vehicle } from "../model";
import { About, Ask, DocRow, Part, PhotosStep, PlaceFields, PolicyPicker, ReviewStep, type StepProps } from "./shared";

const SECTIONS = ["To start", "Mains", "From the grill", "To share", "Sweet", "Drinks"];
const HANDOVER = ["Pick up in store", "Delivered in the city", "Delivered to a guest’s room", "Sent abroad"];
const asPills = (items: string[]) => items.map((i) => ({ id: i, name: i }));

/** Restaurant, shop and transport: the same shape, each with its own questions. */
export function LightStep(props: StepProps) {
  const { l, set, step } = props, code = codeOf(l), k = KINDS[l.kind];
  const ask = {
    restaurant: ["Tell us about the restaurant", "The name over the door, the food and how to find you."],
    shop: ["Tell us about the shop", "What it’s called, what you sell and how to find you."],
    transport: ["What kind of ride is it?", "One listing for each service. Airport runs and day hire work best apart."],
  }[l.kind as "restaurant" | "shop" | "transport"];
  switch (step) {
    case "basics": return (
      <><Ask title={ask[0]}>{ask[1]}</Ask>
        <Field label={l.kind === "transport" ? "Service name" : `${k.name} name`} value={l.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
        <Part title={k.subLabel}><Pills label={k.subLabel} items={asPills(k.subs)} value={l.sub} onPick={(sub) => set({ sub })} /></Part>
        <About l={l} set={set} hint={l.kind === "restaurant" ? "Two or three sentences. The smell, the noise, the dish people come back for." : undefined} />
        <PlaceFields l={l} set={set} addressLabel={l.kind === "transport" ? "Where you’re based" : "Street address"} addressHint={l.kind === "transport" ? "Not shown to passengers. Optional." : undefined} /></>
    );
    case "menu": return (
      <><Ask title="What’s on the menu?">Start with the dishes people come for. You can add the rest later.</Ask>
        <ItemList<Dish> items={l.menu} noun="dish" onChange={(menu) => set({ menu })} make={() => ({ name: "", section: l.menu.at(-1)?.section ?? SECTIONS[0], note: "", price: 0 })} missing={(d) => (!d.name.trim() ? "Give the dish a name." : !d.price ? "Set a price." : null)} row={(d) => ({ title: d.name, note: `${d.section}${d.note ? `. ${d.note}` : ""}`, end: money(d.price, code) })}
          fields={(d, put) => <><Field label="Dish" value={d.name} onChange={(e) => put({ name: e.target.value })} /><Select label="Section" value={d.section} onChange={(e) => put({ section: e.target.value })}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</Select><Field label="What’s in it" hint="Say if it has nuts, shellfish or dairy." value={d.note} onChange={(e) => put({ note: e.target.value })} /><MoneyField label="Price" code={code} value={d.price} onChange={(price) => put({ price })} /></>} /></>
    );
    case "tables": return (
      <><Ask title="How many can you seat, and when?">We use this to stop two parties booking the same table.</Ask>
        <Part title="Tables"><ItemList<TableSize> items={l.tables} noun="table size" onChange={(tables) => set({ tables })} make={() => ({ name: "", seats: 2, count: 1 })} missing={(t) => (t.name.trim() ? null : "Give it a name, like “Tables for two”.")} row={(t) => ({ title: t.name, note: `Seats ${t.seats}`, end: `${t.count} of these` })}
          fields={(t, put) => <><Field label="Name" value={t.name} placeholder={`Tables for ${t.seats}`} onChange={(e) => put({ name: e.target.value })} /><Stepper label="Seats" value={t.seats} min={1} max={60} onChange={(seats) => put({ seats })} /><Stepper label="How many you have" value={t.count} min={1} max={200} onChange={(count) => put({ count })} /></>} /></Part>
        <Part title="Sittings"><ItemList<Sitting> items={l.sittings} noun="sitting" onChange={(sittings) => set({ sittings })} make={() => ({ name: l.sittings.length ? "Dinner" : "Lunch", from: l.sittings.length ? "18:30" : "12:00", to: l.sittings.length ? "22:30" : "15:00", minutes: 90 })} missing={(s) => (!s.name.trim() ? "Give the sitting a name." : s.from >= s.to ? "It should end after it starts." : null)} row={(s) => ({ title: s.name, note: `${s.from} to ${s.to}`, end: `${s.minutes} min a table` })}
          fields={(s, put) => <><Field label="Name" value={s.name} onChange={(e) => put({ name: e.target.value })} /><div className="k-two items-start"><Field label="First table" type="time" value={s.from} onChange={(e) => put({ from: e.target.value })} /><Field label="Kitchen closes" type="time" value={s.to} onChange={(e) => put({ to: e.target.value })} /></div><Stepper label="How long each table has" value={s.minutes} min={30} max={300} onChange={(m) => put({ minutes: m > s.minutes ? s.minutes + 15 : s.minutes - 15 })} say={(n) => `${n} min`} /></>} /></Part>
        <Part title="If someone cancels"><PolicyPicker value={l.policy} onPick={(policy) => set({ policy })} /></Part></>
    );
    case "products": return (
      <><Ask title="What do you sell?">Four or five things people love is a good start.</Ask>
        <ItemList<Product> items={l.products} noun="product" onChange={(products) => set({ products })} make={() => ({ name: "", note: "", price: 0, stock: 1 })} missing={(p) => (!p.name.trim() ? "Give the product a name." : !p.price ? "Set a price." : null)} row={(p) => ({ title: p.name, note: `${p.note ? `${p.note}. ` : ""}${p.stock ? `${p.stock} in stock` : "Sold out"}`, end: money(p.price, code) })}
          fields={(p, put) => <><Field label="Product" value={p.name} onChange={(e) => put({ name: e.target.value })} /><Field label="Size, colour or material" value={p.note} onChange={(e) => put({ note: e.target.value })} /><MoneyField label="Price" code={code} value={p.price} onChange={(price) => put({ price })} /><NumberField label="In stock" hint="At 0 it shows as sold out." value={p.stock} onChange={(stock) => put({ stock })} /></>} /></>
    );
    case "handover": return (
      <><Ask title="How do people get their order?">Pick all that apply. Travellers often want it at their hotel.</Ask>
        <Pills label="Handover" items={asPills(HANDOVER)} value={l.handover} onPick={(id) => set({ handover: l.handover.includes(id) ? l.handover.filter((x) => x !== id) : [...l.handover, id] })} />
        <Part title="Opening hours" note={<>The same every day here. For different hours on different days, or days you’re closed, use your <KitLink to="/listing" className="k-link">business details</KitLink>.</>}><div className="k-two items-start"><Field label="Opens" type="time" value={l.opens} onChange={(e) => set({ opens: e.target.value })} /><Field label="Closes" type="time" value={l.closes} onChange={(e) => set({ closes: e.target.value })} /></div></Part>
        <Part title="Returns" note="What happens if someone changes their mind before they collect it."><PolicyPicker shop value={l.policy} onPick={(policy) => set({ policy })} /></Part></>
    );
    case "vehicles": return (
      <><Ask title="What will they travel in?">Count seats for passengers, not the driver.</Ask>
        <ItemList<Vehicle> items={l.vehicles} noun="vehicle" onChange={(vehicles) => set({ vehicles, ...(LIVE && { routes: renamed(l, vehicles) }) })} make={() => ({ name: "", seats: 3, bags: 2, count: 1 })} missing={(v) => (v.name.trim() ? null : "Say what it is, like “Saloon” or “Speedboat”.")} row={(v) => ({ title: v.name, note: `${plural(v.seats, "passenger")}, ${plural(v.bags, "large bag")}`, end: v.count > 1 ? `${v.count} of these` : undefined })}
          fields={(v, put) => <><Field label="Vehicle" value={v.name} placeholder="Saloon" onChange={(e) => put({ name: e.target.value })} /><Stepper label="Passengers" value={v.seats} min={1} max={80} onChange={(seats) => put({ seats })} /><Stepper label="Large bags" value={v.bags} max={80} onChange={(bags) => put({ bags })} /><Stepper label="How many you have" value={v.count} min={1} max={200} onChange={(count) => put({ count })} /></>} /></>
    );
    case "routes": return (
      <><Ask title="Where do you go, and for how much?">Fixed prices win. Travellers want to know before they land.</Ask>
        {!l.vehicles.length && <Notice tone="warn" title="Add a vehicle first">Each route needs to know which vehicle it’s for.</Notice>}
        <ItemList<Route> items={l.routes} noun="route" onChange={(routes) => set({ routes })} make={() => ({ from: `${l.city} airport`, to: "", vehicle: l.vehicles[0]?.name ?? "", price: 0 })} missing={(r) => (!r.from.trim() || !r.to.trim() ? "Say where it starts and ends." : !r.price ? "Set a price." : null)} row={(r) => ({ title: `${r.from} to ${r.to}`, note: r.vehicle, end: money(r.price, code) })}
          fields={(r, put) => <><Field label="From" value={r.from} onChange={(e) => put({ from: e.target.value })} /><Field label="To" value={r.to} placeholder="Victoria Island" onChange={(e) => put({ to: e.target.value })} />{l.vehicles.length > 0 && <Select label="Vehicle" value={r.vehicle} onChange={(e) => put({ vehicle: e.target.value })}>{l.vehicles.map((v) => <option key={v.id}>{v.name}</option>)}</Select>}<MoneyField label="Price for the ride" code={code} value={r.price} onChange={(price) => put({ price })} /></>} />
        <TextArea label="What happens at pickup" hint="Where the driver stands, how long they wait, what happens if a flight is late." value={l.rideNote} onChange={(e) => set({ rideNote: e.target.value })} />
        <Part title="If someone cancels"><PolicyPicker value={l.policy} onPick={(policy) => set({ policy })} /></Part></>
    );
    case "papers": return <><Ask title="Papers for the road">Only our checking team sees these.</Ask><div className="sell-docs"><DocRow l={l} set={set} id="permit" /><DocRow l={l} set={set} id="insurance" /></div></>;
    case "photos": return <><Ask title={l.kind === "restaurant" ? "Make them hungry" : l.kind === "shop" ? "Show what you sell" : "Show the ride"}>{l.kind === "restaurant" ? "At least three: a dish, the room and people enjoying it." : l.kind === "shop" ? "At least three. Daylight and a plain background work best." : "At least two: outside, and where passengers sit."}</Ask><PhotosStep l={l} set={set} /></>;
    default: return <ReviewStep {...props} />;
  }
}

/** A route goes by its vehicle's name, so it needs the new one too. BRDRS does the same as the vehicles are saved. */
const renamed = (l: Listing, vehicles: Vehicle[]) => l.routes.map((r) => ({ ...r, vehicle: vehicles.find((v) => v.id === l.vehicles.find((was) => was.name === r.vehicle)?.id)?.name ?? r.vehicle }));

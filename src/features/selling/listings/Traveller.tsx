"use client";
import type { ReactNode } from "react";
import { Camera, Heart } from "lucide-react";
import { useMe } from "@/lib/api/me";
import { day, joined, money, plural } from "../lib";
import { Photo } from "../ui";
import { codeOf, fromPrice, isEvent, isTreat, KINDS, kindName, placeOf, policyOf, type Listing } from "./model";

const hours = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`);
export { hours };

function Row({ img, title, note, price, per }: { img?: string; title: string; note?: string; price?: string; per?: string }) {
  return <li>{img && <Photo src={img} />}<span><b>{title}</b>{note && <small>{note}</small>}</span>{price && <em>{price}{per && <small> {per}</small>}</em>}</li>;
}

/** The listing as travellers see it on the website and app. Always dark, like the website. */
export function TravellerView({ l }: { l: Listing }) {
  const k = KINDS[l.kind], code = codeOf(l), from = fromPrice(l), policy = policyOf(l.policy), seller = useMe().vendor.name;
  const photo = (i: number) => l.photos[(i + 1) % Math.max(1, l.photos.length)]?.src;
  const options: Record<Listing["kind"], () => ReactNode> = {
    stay: () => l.rooms.map((r, i) => <Row key={r.id} img={photo(i)} title={r.name} note={`${r.bed} bed, sleeps ${r.guests}`} price={r.price ? money(r.price, code) : undefined} per={k.per} />),
    experience: () => l.prices.map((p) => <Row key={p.id} title={p.name} note={p.note} price={p.free ? "Free" : p.price ? money(p.price, code) : undefined} />),
    restaurant: () => l.menu.slice(0, 6).map((d) => <Row key={d.id} title={d.name} note={d.note} price={d.price ? money(d.price, code) : undefined} />),
    shop: () => l.products.map((p) => <Row key={p.id} title={p.name} note={p.stock ? p.note : "Sold out"} price={p.price ? money(p.price, code) : undefined} />),
    transport: () => l.routes.map((r) => <Row key={r.id} title={`${r.from} to ${r.to}`} note={r.vehicle} price={r.price ? money(r.price, code) : undefined} />),
  };
  const facts: [string, string][] = [
    [`Sold by ${seller}`, "You pay BRDRS, never the seller directly."],
    ...(policy ? [[policy.name === "No refunds" ? (l.kind === "shop" ? "Every sale is final" : "No refunds, but you can pass it on") : `${policy.name} ${l.kind === "shop" ? "returns" : "cancellation"}`, l.kind === "shop" && policy.id === "none" ? "Check the size and colour before you pay." : policy.line] as [string, string]] : []),
    ...(l.kind === "stay" ? [[`Check in from ${l.checkIn}`, `Leave by ${l.checkOut}.`] as [string, string]] : []),
    ...(l.kind === "stay" && (l.pets || l.children) ? [["Who can come", `${joined([...(l.children ? ["Children"] : []), ...(l.pets ? ["pets"] : [])])} welcome.`] as [string, string]] : []),
    ...(l.kind === "experience" && l.included.length ? [["Included", `${joined(l.included)}.`] as [string, string]] : []),
    ...(l.bring.length ? [["Bring", `${joined(l.bring)}.`] as [string, string]] : []),
    ...(l.kind === "experience" && l.minAge ? [[`${l.minAge} and over`, "Bring photo ID."] as [string, string]] : []),
    ...(l.kind === "restaurant" && l.sittings.length ? [["Sittings", `${joined(l.sittings.map((s) => `${s.name} ${s.from} to ${s.to}`))}.`] as [string, string]] : []),
    ...(l.kind === "shop" && l.handover.length ? [["Getting your order", `${joined(l.handover)}.`] as [string, string]] : []),
    ...(l.kind === "transport" && l.vehicles.length ? [["Vehicles", `${joined(l.vehicles.map((v) => `${v.name} for ${v.seats}`))}.`] as [string, string]] : []),
    ...(placeOf(l) && l.kind !== "transport" ? [[placeOf(l), l.kind === "stay" ? "You get the exact address once you book." : "Directions arrive with your booking."] as [string, string]] : []),
  ];
  const any = { stay: l.rooms, experience: l.prices, restaurant: l.menu, shop: l.products, transport: l.routes }[l.kind].length > 0;
  return (
    <div className="sell-view">
      <div className="lead">
        {l.photos[0] ? <Photo src={l.photos[0].src} className="cover" /> : <span className="nophoto"><Camera aria-hidden />Your cover photo</span>}
        <span className="heart"><Heart aria-hidden /></span>
        <div className="tx">
          <h3 data-off={l.name ? undefined : ""}>{l.name || "Your title"}</h3>
          <p><b>{isEvent(l) && l.date ? `${day(l.date)}, ${l.doors}` : kindName(l)}</b><span>{placeOf(l) || "Where it is"}</span></p>
        </div>
      </div>
      <div className="in">
        <div>
          <p className="about" data-off={l.about ? undefined : ""}>{l.about || "Your description goes here. A couple of sentences is plenty."}</p>
          {l.highlights.length > 0 && <ul className="tags">{l.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
          {any && <><h4>{isTreat(l) ? "Choose a treatment" : isEvent(l) || l.kind !== "experience" ? k.choose : "Who’s coming"}</h4><ul className="opts">{options[l.kind]()}</ul></>}
          {l.stops.length > 0 && <><h4>How it goes</h4><ol className="plan">{l.stops.map((s) => <li key={s.id}><b>{s.name}</b><span>{[s.note, hours(s.minutes)].filter(Boolean).join(", ")}</span></li>)}</ol></>}
          {l.amenities.length > 0 && <><h4>What you get</h4><ul className="tags">{l.amenities.map((a) => <li key={a}>{a}</li>)}</ul></>}
        </div>
        <dl>{facts.map(([t, n]) => <div key={t}><dt>{t}</dt><dd>{n}</dd></div>)}</dl>
      </div>
      <div className="dock"><span><b>{from ? `From ${money(from, code)}` : l.prices.some((p) => p.free) ? "Free" : "No price yet"}</b>{l.kind === "stay" && l.minNights > 1 && <small>{plural(l.minNights, "night")} minimum</small>}</span><i>{k.book}</i></div>
    </div>
  );
}

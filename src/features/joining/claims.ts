"use client";
/* BRDRS's own list of places, for "claim your listing". The demo's names match the sample listings on the website. */
import { useEffect, useState } from "react";
import { usePlaces, type ClaimWay, type Place } from "@/lib/api/joining";
import { LIVE } from "@/lib/live";
import { photoOf, type TypeId } from "./data";

export interface Listed { id: string; name: string; type: TypeId; area: string; country: string; street: string; img: string; focus?: string; /** Masked, as the owner would recognise it. */ phone: string; site?: string; taken?: boolean; /** How somebody can prove it's theirs. */ ways?: ClaimWay[]; emailAsks?: string }
export const LISTED: Listed[] = [
  { id: "cl-1", name: "The Long Table", type: "restaurant", area: "Yaba, Lagos", country: "NG", street: "14 Sample Street, Yaba", img: "/media/supper.jpg", phone: "+234 ••• ••• 0142", site: "example.com" },
  { id: "cl-2", name: "Suya After Hours", type: "restaurant", area: "Lekki, Lagos", country: "NG", street: "3 Sample Close, Lekki", img: "/media/skewers.jpg", phone: "+234 ••• ••• 0177" },
  { id: "cl-3", name: "Rooftop Sundays", type: "events", area: "Ikoyi, Lagos", country: "NG", street: "Roof level, 21 Sample Road, Ikoyi", img: "/media/rooftop-bar.jpg", focus: "50% 30%", phone: "+234 ••• ••• 0119", taken: true },
  { id: "cl-4", name: "The Coconut Run", type: "tour", area: "Chaguaramas, Port of Spain", country: "TT", street: "Jetty 2, Sample Marina, Chaguaramas", img: "/media/coconuts.jpg", phone: "+1 868 ••• 0133", site: "example.com" },
  { id: "cl-5", name: "Fire and Lime", type: "restaurant", area: "Woodbrook, Port of Spain", country: "TT", street: "8 Sample Avenue, Woodbrook", img: "/media/grill-plate.jpg", phone: "+1 868 ••• 0158" },
  { id: "cl-6", name: "Palm Cove", type: "hotel", area: "Tobago", country: "TT", street: "Sample Bay Road, Tobago", img: "/media/palm-pool.jpg", focus: "50% 62%", phone: "+1 868 ••• 0126", site: "example.com" },
];
const plain = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9 ]/g, "").trim();
export const search = (q: string) => { const words = plain(q).split(" ").filter(Boolean); return words.length ? LISTED.filter((l) => words.every((w) => plain(`${l.name} ${l.area}`).includes(w))) : []; };

export const listedFrom = (p: Place): Listed => ({ ...p, img: p.img ?? photoOf(p.type, p.country), phone: p.phone ?? "", site: p.site ?? undefined, emailAsks: p.emailAsks ?? undefined });
/** What somebody has typed, once they pause. */
export function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => { const t = setTimeout(() => setSettled(text), 400); return () => clearTimeout(t); }, [text]);
  return settled;
}
function useRealListed(name: string) {
  const q = useSettled(name.trim()), found = usePlaces(plain(q).length < 5 ? "" : q).data?.places.find((l) => !l.taken && plain(l.name) === plain(name));
  return found && listedFrom(found);
}
/** The place an owner may be typing in from scratch, when it is on the list already. */
export const useListed: (name: string) => Listed | undefined = LIVE ? useRealListed : (name) => (plain(name).length < 5 ? undefined : LISTED.find((l) => plain(l.name) === plain(name)));

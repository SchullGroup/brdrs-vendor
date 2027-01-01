"use client";
import { useState } from "react";
import { Building, Building2, House, KeyRound, TreePalm } from "lucide-react";
import { Btn, Field, Lines, Notice, PickOne, Pills, Select, TextArea, Toggle } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { usePayoutSettings } from "@/lib/api/payments";
import { LIVE } from "@/lib/live";
import { countryOf, dates, money, plural, sign } from "../../lib";
import { ItemList, MoneyField, NumberField, Stepper } from "../../ui";
import { CalendarFeeds } from "../CalendarFeeds";
import { AMENITIES, BEDS, codeOf, LANGUAGES, problems, STEPS, type Listing, type Room } from "../model";
import { About, Ask, DocRow, onLeave, Part, PhotosStep, PlaceFields, PolicyPicker, ReviewStep, type StepProps } from "./shared";

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const TYPES = [
  { id: "Hotel", title: "Hotel", note: "Several rooms, a reception, daily cleaning", icon: <Building2 aria-hidden /> },
  { id: "Apartment", title: "Apartment", note: "A whole flat with its own kitchen", icon: <Building aria-hidden /> },
  { id: "Villa", title: "Villa", note: "A whole house, often with a pool or garden", icon: <TreePalm aria-hidden /> },
  { id: "Guesthouse", title: "Guesthouse", note: "Rooms in a home where the host lives nearby", icon: <House aria-hidden /> },
  { id: "Short-let", title: "Short-let", note: "A furnished place let for days or weeks", icon: <KeyRound aria-hidden /> },
];

export function StayStep(props: StepProps) {
  const { l, set, step } = props, code = codeOf(l), accounts = usePayoutSettings().data?.accounts, account = accounts?.find((a) => a.currency === code) ?? accounts?.[0];
  switch (step) {
    case "type": return <><Ask title="What kind of place is it?">Travellers use this to filter, so pick the one they’d call it.</Ask><PickOne label="Property type" items={TYPES} value={l.sub || null} onPick={(sub) => set({ sub })} /></>;
    case "place": return <><Ask title="What’s it called, and where is it?">Travellers see the area before they book, and the exact address after.</Ask><Field label="Property name" value={l.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /><About l={l} set={set} /><PlaceFields l={l} set={set} /></>;
    case "rooms": return <Rooms {...props} />;
    case "facilities": return (
      <><Ask title="What can guests use?">Tick only what works today. Backup power and Wi-Fi are what travellers ask about most.</Ask>
        {AMENITIES.map((g) => <Part key={g.group} title={g.group}><Pills label={g.group} items={g.items.map((i) => ({ id: i, name: i }))} value={l.amenities} onPick={(id) => set({ amenities: toggle(l.amenities, id) })} /></Part>)}
        <Part title="Languages your team speaks"><Pills label="Languages" items={LANGUAGES.map((i) => ({ id: i, name: i }))} value={l.languages} onPick={(id) => set({ languages: toggle(l.languages, id) })} /></Part></>
    );
    case "rules": return (
      <><Ask title="What are the house rules?">Clear rules mean fewer awkward messages on the day.</Ask>
        <div className="k-two items-start"><Field label="Check-in from" type="time" value={l.checkIn} onChange={(e) => set({ checkIn: e.target.value })} /><Field label="Check-out by" type="time" value={l.checkOut} onChange={(e) => set({ checkOut: e.target.value })} /></div>
        <div className="k-opts"><Toggle title="Children are welcome" on={l.children} onChange={(children) => set({ children })} /><Toggle title="Pets are welcome" on={l.pets} onChange={(pets) => set({ pets })} /><Toggle title="Parties and events are allowed" on={l.parties} onChange={(parties) => set({ parties })} /><Toggle title="Smoking is allowed inside" on={l.smoking} onChange={(smoking) => set({ smoking })} /></div>
        <TextArea label="Anything else guests should know" hint="Quiet hours, gate codes, who to call. Optional." value={l.houseNote} onChange={(e) => set({ houseNote: e.target.value })} />
        <Part title="If a guest cancels" note="Pick one of the BRDRS standard policies. You can change it later for new bookings."><PolicyPicker value={l.policy} onPick={(policy) => set({ policy })} /></Part></>
    );
    case "photos": return <><Ask title="Show them the place">At least five. Put the one that made you want to stay there first.</Ask><PhotosStep l={l} set={set} /></>;
    case "prices": return <Prices {...props} />;
    case "calendar": return (
      <><Ask title="When can guests stay?">Set it once here. You can block dates any time from the calendar.</Ask>
        <div className="k-two items-start"><Field label="First night guests can book" type="date" value={l.openFrom} onChange={(e) => set({ openFrom: e.target.value })} /><Select label="How far ahead they can book" value={String(l.openMonths)} onChange={(e) => set({ openMonths: Number(e.target.value) })}>{[3, 6, 12, 18].map((n) => <option key={n} value={n}>{n} months</option>)}</Select></div>
        <div><Stepper label="Shortest stay" value={l.minNights} min={1} max={30} onChange={(minNights) => set({ minNights })} say={(n) => plural(n, "night")} /><Stepper label="Notice you need before arrival" value={l.noticeDays} max={30} onChange={(noticeDays) => set({ noticeDays })} say={(n) => (n ? plural(n, "day") : "None")} /></div>
        <Part title="Already selling it somewhere else?" note="Link your other calendars and dates booked there are blocked here too."><CalendarFeeds id={l.id} /></Part></>
    );
    case "money": return (
      <><Ask title="Where should the money go?">Guests pay BRDRS. We pay you in {sign(code)} after each stay.</Ask>
        <PickOne label="Payout account" value={l.payout || null} onPick={(payout) => set({ payout })} items={[{ id: "main", title: "The account you already use", note: account ? `${account.label}. From your payout settings.` : "You haven’t added one yet. You can do it in payout settings." }, { id: "new", title: "A different account for this listing", note: "You’ll add it in payout settings after this." }]} />
        {l.payout === "new" && <Notice title="Add the account in payout settings">We check new accounts before the first payout. <KitLink to="/payments/payout-settings" className="k-link">Open payout settings</KitLink></Notice>}
        <Part title="Tax" note="We put this on your statements. It’s never shown to guests."><div className="k-two items-start"><Field label="Name on your tax record" value={l.taxName} onChange={(e) => set({ taxName: e.target.value })} /><Field label="Tax number" hint="Leave it out if you don’t have one yet." value={l.taxId} onChange={(e) => set({ taxId: e.target.value })} /></div></Part>
        <Part title="Invoices"><Field label="Send invoices and statements to" type="email" autoComplete="email" value={l.invoiceEmail} onChange={(e) => set({ invoiceEmail: e.target.value })} /></Part></>
    );
    case "legal": return (
      <><Ask title="Show us you’re set up properly">Only our checking team sees these. A clear photo of each page is fine.</Ask>
        <div className="sell-docs"><DocRow l={l} set={set} id="registration" /><DocRow l={l} set={set} id="licence" /><DocRow l={l} set={set} id="insurance" /></div>
        <p className="k-soft">Insurance is optional here, though some places need it by law. {/* TODO(copy): BRDRS to confirm which papers each country needs. */}</p>
        <Toggle title="I accept the BRDRS vendor terms" note="And I’m allowed to let this property." on={l.terms} onChange={(terms) => set({ terms })} />
        <p><KitLink to="/settings/support" className="k-link">Read the agreement</KitLink></p></>
    );
    default: return <ReviewStep {...props} />;
  }
}

function Rooms({ l, set }: StepProps) {
  const whole = l.sub === "Villa" || l.sub === "Apartment" || l.sub === "Short-let";
  return (
    <><Ask title={whole ? "What does a guest get?" : "Which rooms do you have?"}>{whole ? "If you let the whole place, add it once. Add more only if guests can book parts of it." : "Add each type once, then say how many you have. A hotel with 20 identical doubles adds one room type."}</Ask>
      <ItemList<Room> items={l.rooms} noun={whole ? "unit" : "room type"} onChange={(rooms) => set({ rooms })} make={() => ({ name: whole ? `The whole ${l.sub.toLowerCase()}` : "", count: 1, bed: "Queen", beds: 1, guests: 2, size: 0, bath: "Private", price: 0 })}
        missing={(r) => (r.name.trim() ? null : "Give it a name guests will recognise.")}
        row={(r) => ({ title: r.name, note: `${plural(r.beds, `${r.bed.toLowerCase()} bed`.trim())}, sleeps ${r.guests}${r.size ? `, ${r.size} m²` : ""}`, end: r.count > 1 ? `${r.count} of these` : undefined })}
        fields={(r, put) => <>
          <Field label="Name" value={r.name} placeholder="Lagoon room" onChange={(e) => put({ name: e.target.value })} />
          <div className="k-two items-start"><Select label="Bed" value={r.bed} onChange={(e) => put({ bed: e.target.value })}>{LIVE && !r.bed && <option value="">Not said</option>}{BEDS.map((b) => <option key={b}>{b}</option>)}</Select><Select label="Bathroom" value={r.bath} onChange={(e) => put({ bath: e.target.value })}>{LIVE && !r.bath && <option value="">Not said</option>}{["Private", "Shared"].map((b) => <option key={b}>{b}</option>)}</Select></div>
          <div><Stepper label="Beds" value={r.beds} min={1} max={20} onChange={(beds) => put({ beds })} /><Stepper label="Most guests" value={r.guests} min={1} max={30} onChange={(guests) => put({ guests })} /><Stepper label="How many of these you have" value={r.count} min={1} max={500} onChange={(count) => put({ count })} /></div>
          <NumberField label="Size in square metres" hint="Optional" value={r.size} onChange={(size) => put({ size })} />
        </>} /></>
  );
}

export function seasonIdeas(l: Listing) {
  return countryOf(l.country).seasons.filter((s) => !l.seasons.some((x) => x.name === s.name)).map((s) => ({ id: s.name, ...s, change: 30, minNights: 3, on: true }));
}
function Prices({ l, set, open, saveNow }: StepProps) {
  const code = codeOf(l), base = l.rooms[0]?.price ?? 0, ideas = seasonIdeas(l);
  const [nights, setNights] = useState(3);
  const full = base * nights, week = nights >= 7 && l.weekly ? (full * l.weekly) / 100 : 0;
  const problem = problems(l).find((p) => p.step === "rooms");
  return (
    <><Ask title="What does a night cost?">Your price before the BRDRS service fee. Guests see the full amount before they pay.</Ask>
      {problem ? <Notice tone="warn" title="Add a room first" actions={<Btn small kind="white" onClick={() => open("rooms")}>Go to {STEPS.stay[2].name.toLowerCase()}</Btn>}>Prices belong to a room, so we need at least one.</Notice>
        : <div className="k-form" {...onLeave(saveNow)}>{l.rooms.map((r) => <MoneyField key={r.id} label={`${r.name} a night`} code={code} value={r.price} onChange={(price) => set({ rooms: l.rooms.map((x) => (x.id === r.id ? { ...x, price } : x)) }, true)} />)}</div>}
      <Part title="Extra ways to pay less" note="Only offer what you’d be happy to honour.">
        <div className="k-opts">
          <Toggle title="Cheaper if they can’t cancel" note={l.nonRefundable ? `${l.nonRefundable}% off, no refund if plans change` : "A lower price for guests who are sure"} on={l.nonRefundable > 0} onChange={(on) => set({ nonRefundable: on ? 10 : 0 })} />
          {l.nonRefundable > 0 && <Stepper label="Percent off for no refund" value={l.nonRefundable} min={5} max={40} onChange={(nonRefundable) => set({ nonRefundable })} say={(n) => `${n}%`} />}
          <Toggle title="Cheaper by the week" note={l.weekly ? `${l.weekly}% off stays of 7 nights or more` : "For stays of 7 nights or more"} on={l.weekly > 0} onChange={(on) => set({ weekly: on ? 10 : 0 })} />
          {l.weekly > 0 && <Stepper label="Percent off by the week" value={l.weekly} min={1} max={50} onChange={(weekly) => set({ weekly })} say={(n) => `${n}%`} />}
        </div>
      </Part>
      <Part title="Your busiest dates" note="Charge more, or ask for longer stays, when everyone is in town.">
        <div className="k-opts">
          {l.seasons.map((s) => <div key={s.id} className="sell-season"><Toggle title={s.name} note={`${dates(s.from, s.to)}. ${s.on ? `${s.change}% more, ${plural(s.minNights, "night")} or longer` : "Usual price"}`} on={s.on} onChange={(on) => set({ seasons: l.seasons.map((x) => (x.id === s.id ? { ...x, on } : x)) })} />{s.on && <Stepper label={`Percent more in ${s.name}`} value={s.change} min={5} max={200} onChange={(change) => set({ seasons: l.seasons.map((x) => (x.id === s.id ? { ...x, change } : x)) })} say={(n) => `${n}%`} />}</div>)}
          {ideas.map((s) => <Toggle key={s.id} title={s.name} note={`${dates(s.from, s.to)}. Usual price`} on={false} onChange={() => set({ seasons: [...l.seasons, s] })} />)}
        </div>
      </Part>
      {base > 0 && <Part title="What a guest would pay you"><div className="sell-sum"><Stepper label="Nights" value={nights} min={1} max={28} onChange={setNights} /><Lines rows={[{ label: `${l.rooms[0].name}, ${plural(nights, "night")}`, value: money(full, code) }, ...(week ? [{ label: "Weekly price", value: money(-week, code) }] : [])]} total={{ label: "Before the service fee", value: money(full - week, code) }} /></div></Part>}</>
  );
}

"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Btn, Field, FormAlert, Lines, Notice, Toggle } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useCan } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { tidy, dates, money, nightsBetween, plural, TODAY, uid, useShow } from "../lib";
import { Group, MoneyField, Sheet, Split, Stepper } from "../ui";
import { ListingFrame, WithListing } from "./Frame";
import { useAutosave } from "./edits";
import { SaveLine, SaveTrouble } from "./Saving";
import { onLeave } from "./steps/shared";
import { codeOf, fromPrice, isOut, isEvent, KINDS, type Listing, type SeasonRate } from "./model";
import { useEditListing } from "./store";
import { seasonIdeas } from "./steps/stay";

export const PricingPage = () => <WithListing>{(l) => <Pricing l={l} />}</WithListing>;

function Pricing({ l }: { l: Listing }) {
  const code = codeOf(l), base = fromPrice(l) ?? 0, nightly = l.kind === "stay", show = useShow(), ideas = seasonIdeas(l);
  const [edit, setEdit] = useState<SeasonRate | null>(show === "season" ? (l.seasons[0] ?? null) : null);
  const { edit: change, save: keep } = useEditListing(l.id), auto = useAutosave(l.id), { busy, error, run, clear } = useSaving(), can = useCan()("LISTING", "EDIT");
  const save = (seasons: SeasonRate[]) => change({ seasons });
  const ask = (s: SeasonRate | null) => { clear(); setEdit(s); };
  const store = async () => { if (edit && await run(() => keep({ seasons: [...l.seasons.filter((s) => s.id !== edit.id), { ...edit, on: true }].sort((a, b) => a.from.localeCompare(b.from)) }), `${edit.name} price saved`)) setEdit(null); };
  const usual = nightly ? l.rooms.map((r) => ({ id: r.id, name: r.name, price: r.price })) : l.kind === "experience" ? l.prices : l.kind === "transport" ? l.routes.map((r) => ({ id: r.id, name: `${r.from} to ${r.to}`, price: r.price })) : [];
  const setUsual = (id: string, price: number) => change(nightly ? { rooms: l.rooms.map((r) => (r.id === id ? { ...r, price } : r)) } : l.kind === "experience" ? { prices: l.prices.map((p) => (p.id === id ? { ...p, price } : p)) } : { routes: l.routes.map((r) => (r.id === id ? { ...r, price } : r)) }, isOut(l));
  const clash = edit && l.seasons.find((s) => s.on && s.id !== edit.id && s.from <= edit.to && s.to >= edit.from);
  const wrong = edit && (!edit.name.trim() ? "Give it a name." : !edit.from || !edit.to ? "Choose both dates." : edit.to < edit.from ? "The last day is before the first." : clash ? `These dates overlap with ${clash.name}. Change one of them.` : "");
  const lead = usual.find((u) => u.price === base) ?? usual[0]; // what `base` is the price of
  const each = KINDS[l.kind].per.replace(/^an? /, "");
  if (!usual.length || isEvent(l)) return (
    <ListingFrame l={l} page="pricing">
      <Notice title={isEvent(l) ? "Ticket prices are set for each ticket" : l.kind === "shop" ? "Prices live with your products" : "Prices live on your menu"} actions={<Btn small kind="white" to={`/listings/setup?id=${l.id}&step=${isEvent(l) ? "prices" : l.kind === "shop" ? "products" : "menu"}`}>{isEvent(l) ? "Edit tickets" : l.kind === "shop" ? "Edit products" : "Edit the menu"}</Btn>}>To run an early price or a deal for a few days, <KitLink className="k-link" to="/grow/promotions/new">make a promotion</KitLink>.</Notice>
    </ListingFrame>
  );
  const rows = [
    { name: "A usual day", price: base, on: true }, { name: "Friday and Saturday", price: tidy(base * (1 + l.weekend / 100)), on: l.weekend > 0 },
    ...l.seasons.filter((s) => s.on).map((s) => ({ name: s.name, price: tidy(base * (1 + s.change / 100)), on: true })),
  ], top = Math.max(...rows.map((r) => r.price));
  return (
    <ListingFrame l={l} page="pricing">
      {LIVE && can && <><div className="sell-setup-top"><SaveLine auto={auto} /></div><SaveTrouble auto={auto} /></>}
      <Split aside={
        <Group title={nightly ? `What the ${lead.name} costs` : `What “${lead.name}” costs`} note="Before the BRDRS service fee.">
          <ul className="sell-prices" aria-live="polite">{rows.filter((r) => r.on).map((r) => <li key={r.name}><span>{r.name}</span><b>{money(r.price, code)}</b><i aria-hidden style={{ transform: `scaleX(${r.price / top})` }} /></li>)}</ul>
          <p className="k-soft mt-5 leading-relaxed">A season price replaces the weekend price. If you change a single day in the calendar, that wins over both.</p>
        </Group>
      }>
        <Group title={nightly ? "Usual price a night" : `Usual price a ${each || "booking"}`}><div className="k-two items-start" {...onLeave(auto.saveNow)}>{usual.map((u) => <MoneyField key={u.id} label={u.name} code={code} value={u.price} onChange={(price) => setUsual(u.id, price)} />)}</div></Group>
        <Group title="Weekends">
          <Toggle title="Charge more on Fridays and Saturdays" note={l.weekend ? `${l.weekend}% more, so ${money(tidy(base * (1 + l.weekend / 100)), code)}` : "Same price every day"} on={l.weekend > 0} onChange={(on) => change({ weekend: on ? 10 : 0 })} />
          {l.weekend > 0 && <div className="mt-3 px-5"><Stepper label="Percent more" value={l.weekend} min={1} max={100} onChange={(weekend) => change({ weekend })} say={(n) => `${n}%`} /></div>}
        </Group>
        <Group title="Busy seasons" note="Set these early. People book big weeks months ahead." action={<Btn small kind="soft" onClick={() => ask({ id: uid(), name: "", from: "", to: "", change: 20, minNights: nightly ? 2 : 1, on: true })}><Plus aria-hidden className="size-4" />Add dates</Btn>}>
          <ul className="k-opts">
            {l.seasons.map((s) => <li key={s.id} className="sell-rule"><Toggle title={s.name} note={`${dates(s.from, s.to)}. ${s.change >= 0 ? `${s.change}% more` : `${-s.change}% less`}${nightly && s.minNights > 1 ? `, ${plural(s.minNights, "night")} or longer` : ""}`} on={s.on} onChange={(on) => save(l.seasons.map((x) => (x.id === s.id ? { ...x, on } : x)))} /><Btn small kind="ghost" onClick={() => ask(s)}>Edit</Btn></li>)}
            {ideas.map((s) => <li key={s.id} className="sell-rule"><Toggle title={s.name} note={`${dates(s.from, s.to)}. ${daysAway(s.from)}`} on={false} onChange={() => ask(s)} /></li>)}
          </ul>
        </Group>
        {nightly && <Group title="Longer stays"><Toggle title="Cheaper by the week" note={l.weekly ? `${l.weekly}% off stays of 7 nights or more` : "For stays of 7 nights or more"} on={l.weekly > 0} onChange={(on) => change({ weekly: on ? 10 : 0 })} />{l.weekly > 0 && <div className="mt-3 px-5"><Stepper label="Percent off" value={l.weekly} min={1} max={50} onChange={(weekly) => change({ weekly })} say={(n) => `${n}%`} /></div>}</Group>}
      </Split>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.name || "Busy dates"} actions={<><Btn disabled={!!wrong} busy={busy} onClick={store}>Save price</Btn>{edit && l.seasons.some((s) => s.id === edit.id) && <Btn kind="soft" onClick={() => { save(l.seasons.filter((s) => s.id !== edit.id)); toast(`${edit.name} removed`, { label: "Undo", run: () => save(l.seasons) }); setEdit(null); }}>Remove</Btn>}</>}>
        {edit && <div className="k-form">
          <Field label="Name" value={edit.name} placeholder="Carnival week" onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <div className="k-two items-start"><Field label="First day" type="date" min={TODAY} value={edit.from} onChange={(e) => setEdit({ ...edit, from: e.target.value })} /><Field label="Last day" type="date" min={edit.from || TODAY} value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.target.value })} /></div>
          <div><Stepper label="Percent more" value={edit.change} min={-50} max={300} onChange={(change) => setEdit({ ...edit, change })} say={(n) => `${n}%`} />{nightly && <Stepper label="Shortest stay" value={edit.minNights} min={1} max={14} onChange={(minNights) => setEdit({ ...edit, minNights })} say={(n) => plural(n, "night")} />}</div>
          {wrong ? <Notice tone="warn" title={wrong} /> : <Lines rows={usual.map((u) => ({ label: u.name, value: money(tidy(u.price * (1 + edit.change / 100)), code) }))} />}
          <FormAlert message={error} />
        </div>}
      </Sheet>
    </ListingFrame>
  );
}
const daysAway = (iso: string) => { const n = nightsBetween(TODAY, iso); return n > 0 ? `${plural(n, "day")} away. No price set yet.` : `On now, until you change it.`; };

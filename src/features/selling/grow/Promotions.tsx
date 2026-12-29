"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, Empty, Field, Notice, Page, PickOne, Status } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { codeOf, fromPrice, kindName } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { addDays, countryOf, dates, longDay, money, plural, TODAY, uid, useParam, useShow } from "../lib";
import { Confirm, Group, Ready, Split, Stepper } from "../ui";
import { addPromo, PROMOS, setPromo, useGrow, type Promo, type PromoKind } from "./store";

const SAY = { running: { name: "Running", tone: "good" }, scheduled: { name: "Scheduled", tone: "info" }, paused: { name: "Paused", tone: "warn" }, ended: { name: "Ended", tone: "plain" } } as const;
export function PromotionsPage() {
  const show = useShow(), all = useGrow((s) => s.promos), listings = useListings(), list = show === "empty" ? [] : all, [end, setEnd] = useState<Promo | null>(null);
  const find = (id: string) => listings.find((x) => x.id === id), name = (id: string) => { const l = find(id); return l ? titleOf(l) : "A listing you removed"; }, codeFor = (id: string) => { const l = find(id); return l ? codeOf(l) : "NGN"; };
  const row = (p: Promo) => (
    <li key={p.id}>
      <b className="off">{p.off}%</b>
      <div><h3>{p.name}</h3><p>{name(p.listing)}. {PROMOS[p.kind].say(p.days)}, {p.stopped ? `stopped ${longDay(p.stopped)}${p.from > p.stopped ? ", before it started" : ""}` : dates(p.from, p.to)}.</p>{p.bookings > 0 && <p><strong>{plural(p.bookings, "booking")}</strong> worth {money(p.earned, codeFor(p.listing))}</p>}</div>
      <Status tone={SAY[p.state].tone}>{SAY[p.state].name}</Status>
      <div className="k-acts">{(p.state === "running" || p.state === "paused") && <Btn small kind="soft" onClick={() => { const next = p.state === "running" ? "paused" : "running"; setPromo(p.id, { state: next }); toast(next === "paused" ? "Promotion paused" : "Promotion running again"); }}>{p.state === "running" ? "Pause" : "Resume"}</Btn>}{p.state !== "ended" ? <Btn small kind="ghost" onClick={() => setEnd(p)}>{p.state === "scheduled" ? "Cancel" : "End"}</Btn> : <Btn small kind="soft" to={`/grow/promotions/new?kind=${p.kind}`}>Run again</Btn>}</div>
    </li>
  );
  const live = list.filter((p) => p.state !== "ended"), ended = list.filter((p) => p.state === "ended");
  return (
    <Ready what="promotions" area="LISTING" level="EDIT">
      <Page title="Promotions" intro="A lower price for the right people at the right time. You choose who, when and how much." actions={list.length > 0 && <Btn to="/grow/promotions/new">Create promotion</Btn>}>
        {!list.length && <Empty title="No promotions yet" actions={<Btn to="/grow/promotions/new">Create promotion</Btn>}>Start with early bird. It brings in people who already know their dates.</Empty>}
        {live.length > 0 && <ul className="sell-promos">{live.map(row)}</ul>}
        {ended.length > 0 && <Group title="Finished"><ul className="sell-promos">{ended.map(row)}</ul></Group>}
        <Confirm open={!!end} onClose={() => setEnd(null)} danger title={`${end?.state === "scheduled" ? "Cancel" : "End"} ${end?.name ?? "this promotion"}?`} action={end?.state === "scheduled" ? "Cancel promotion" : "End promotion"} onConfirm={() => { if (end) setPromo(end.id, { state: "ended", stopped: TODAY }); setEnd(null); toast(end?.state === "scheduled" ? "Promotion cancelled" : "Promotion ended"); }}>{end?.state === "scheduled" ? "It won’t start. Everyone keeps paying your usual price." : "New guests pay your usual price from now on. Bookings already made keep the lower one."}</Confirm>
      </Page>
    </Ready>
  );
}

/* TODO(copy): BRDRS to confirm that two promotions never add up. */
const WINDOW: Partial<Record<PromoKind, { label: string; min: number; max: number; start: number; one: string }>> = { early: { label: "How far ahead must they book?", min: 14, max: 180, start: 60, one: "day" }, last: { label: "How close to the visit?", min: 1, max: 14, start: 3, one: "day" }, long: { label: "How many nights?", min: 3, max: 28, start: 5, one: "night" } };
export function NewPromotionPage() {
  const vendor = useMe().vendor.id, asked = useParam("kind"), router = useRouter(), listings = useListings().filter((l) => l.status === "live" || l.status === "paused"), running = useGrow((s) => s.promos);
  const [kind, setKind] = useState<PromoKind>(asked && asked in PROMOS ? (asked as PromoKind) : "early"), [listing, setListing] = useState(listings[0]?.id ?? ""), [off, setOff] = useState(10), [days, setDays] = useState<number | null>(null), [from, setFrom] = useState(TODAY), [to, setTo] = useState(addDays(TODAY, 60)), [name, setName] = useState("");
  const l = listings.find((x) => x.id === listing), code = l ? codeOf(l) : "NGN", price = (l && fromPrice(l)) || 0, now = price * (1 - off / 100), w = WINDOW[kind], n = days ?? w?.start ?? 0, bad = to <= from;
  const clash = running.find((p) => p.listing === listing && p.state !== "ended" && p.from <= to && p.to >= from), seasons = l ? countryOf(l.country).seasons.filter((s) => s.to >= TODAY) : [];
  const save = () => { addPromo({ id: uid(), vendor, kind, name: name.trim() || PROMOS[kind].name, listing, off, days: n, from, to, state: from <= TODAY ? "running" : "scheduled", bookings: 0, earned: 0 }); toast(from <= TODAY ? "Promotion is running" : `Promotion starts ${longDay(from)}`); router.push("/grow/promotions"); };
  return (
    <Ready what="promotions" area="LISTING" level="EDIT">
      <Page back={{ to: "/grow/promotions", label: "Promotions" }} title="Create promotion">
        {!listings.length ? <Empty title="You need a live listing first" actions={<Btn to="/listings">Go to listings</Btn>}>Promotions change the price of something people can already book.</Empty> : (
          <Split aside={
            <section className="sell-price" aria-label="What travellers will see">
              <p className="k-soft">What travellers will see</p>
              <h2>{l && titleOf(l)}</h2>
              <p className="was"><span className="sr-only">Usual price </span><s>{money(price, code)}</s></p>
              <p className="now"><span className="sr-only">Now </span>{money(now, code)}</p>
              <p>{PROMOS[kind].say(n)}. {bad ? "" : `${dates(from, to)}.`}</p>
              <p className="k-soft">You give up {money(price - now, code)} on each {l?.kind === "stay" ? "night" : "booking"} at your lowest price, before fees.</p>
            </section>
          }>
            <PickOne label="What kind" value={kind} onPick={(k) => { setKind(k); setDays(null); }} items={(Object.keys(PROMOS) as PromoKind[]).filter((k) => k !== "long" || l?.kind === "stay").map((k) => ({ id: k, title: PROMOS[k].name, note: PROMOS[k].line }))} />
            <Group title="Which listing"><PickOne label="Which listing" value={listing} onPick={(id) => { setListing(id); if (kind === "long") setKind("early"); }} items={listings.map((x) => ({ id: x.id, title: titleOf(x), note: kindName(x) }))} cols /></Group>
            <Group title="How much and when">
              <div className="sell-season"><Stepper label="Take off" value={off} min={5} max={60} onChange={setOff} say={(x) => `${x}%`} />{w && <Stepper label={w.label} value={n} min={w.min} max={w.max} onChange={setDays} say={(x) => plural(x, w.one)} />}</div>
              {(kind === "season" || kind === "quiet") && seasons.length > 0 && kind === "season" && <div className="k-acts mt-4">{seasons.map((s) => <Btn key={s.name} small kind="soft" onClick={() => { setFrom(s.from < TODAY ? TODAY : s.from); setTo(s.to); }}>{s.name}</Btn>)}</div>}
              <div className="k-two items-start mt-5"><Field label="Starts" type="date" min={TODAY} value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Ends" type="date" min={from} value={to} error={bad ? "End after it starts." : undefined} onChange={(e) => setTo(e.target.value)} /></div>
            </Group>
            <Field label="Name" hint="Only your team sees this." placeholder={PROMOS[kind].name} value={name} onChange={(e) => setName(e.target.value)} />
            {clash && <Notice tone="warn" title={`${clash.name} runs at the same time`}>Travellers get whichever takes more off. The two never add up.</Notice>}
            {off >= 40 && <Notice tone="warn" title={`${off}% is a lot to give away`}>Check that {money(now, code)} still covers your costs and your BRDRS fee.</Notice>}
            <div className="k-acts"><Btn disabled={bad || !l} onClick={save}>{from <= TODAY ? "Start promotion" : "Schedule promotion"}</Btn><Btn kind="soft" to="/grow/promotions">Cancel</Btn></div>
          </Split>
        )}
      </Page>
    </Ready>
  );
}

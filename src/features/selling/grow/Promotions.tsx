"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Btn, Empty, Field, FormAlert, Notice, Page, PickOne, Status } from "@/kit/kit";
import { useListingRows } from "@/lib/api/listings";
import type { NewOffer } from "@/lib/api/grow";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { fromPrice, kindName } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { addDays, countryOf, dates, longDay, money, plural, TODAY, useParam, useShow } from "../lib";
import { Confirm, Group, Ready, Split, Stepper } from "../ui";
import { Codes } from "./Codes";
import { PROMOS, useCodeFor, usePromos, usePromoVerbs, type Promo, type PromoKind } from "./store";

const SAY = { running: { name: "Running", tone: "good" }, scheduled: { name: "Scheduled", tone: "info" }, paused: { name: "Paused", tone: "warn" }, ended: { name: "Ended", tone: "plain" } } as const;
export function PromotionsPage() {
  const show = useShow(), { promos: all, query } = usePromos(), { move } = usePromoVerbs(), listings = useListings(), list = show === "empty" ? [] : all, [end, setEnd] = useState<Promo | null>(null), [busy, setBusy] = useState(false);
  const stop = async () => { if (!end) return; setBusy(true); await tap(() => move(end.id, "end"), end.state === "scheduled" ? "Promotion cancelled" : "Promotion ended"); setEnd(null); setBusy(false); };
  const find = (id: string) => listings.find((x) => x.id === id), name = (id: string) => { const l = find(id); return l ? titleOf(l) : "A listing you removed"; }, codeFor = useCodeFor();
  const row = (p: Promo) => (
    <li key={p.id}>
      <b className="off">{p.off}%</b>
      <div><h3>{p.name}</h3><p>{p.title ?? name(p.listing)}. {PROMOS[p.kind].say(p.days)}, {p.stopped ? `stopped ${longDay(p.stopped)}${p.from > p.stopped ? ", before it started" : ""}` : p.to ? dates(p.from, p.to) : `from ${longDay(p.from)}`}.</p>{p.bookings > 0 && <p><strong>{plural(p.bookings, "booking")}</strong> worth {p.worth ?? money(p.earned, codeFor(p.listing))}</p>}</div>
      <Status tone={SAY[p.state].tone}>{SAY[p.state].name}</Status>
      <div className="k-acts">{(p.state === "running" || p.state === "paused") && <Btn small kind="soft" onClick={() => void (p.state === "running" ? tap(() => move(p.id, "pause"), "Promotion paused") : tap(() => move(p.id, "resume"), "Promotion running again"))}>{p.state === "running" ? "Pause" : "Resume"}</Btn>}{p.state !== "ended" ? <Btn small kind="ghost" onClick={() => setEnd(p)}>{p.state === "scheduled" ? "Cancel" : "End"}</Btn> : <Btn small kind="soft" to={`/grow/promotions/new?kind=${p.kind}`}>Run again</Btn>}</div>
    </li>
  );
  const live = list.filter((p) => p.state !== "ended"), ended = list.filter((p) => p.state === "ended");
  return (
    <Ready what="promotions" area="LISTING" level="EDIT" query={query}>
      <Page title="Promotions" intro="A lower price for the right people at the right time. You choose who, when and how much." actions={list.length > 0 && <Btn to="/grow/promotions/new">Create promotion</Btn>}>
        {!list.length && <Empty title="No promotions yet" actions={<Btn to="/grow/promotions/new">Create promotion</Btn>}>Start with early bird. It brings in people who already know their dates.</Empty>}
        {live.length > 0 && <ul className="sell-promos">{live.map(row)}</ul>}
        {ended.length > 0 && <Group title="Finished"><ul className="sell-promos">{ended.map(row)}</ul></Group>}
        {LIVE && <Codes />}
        <Confirm open={!!end} onClose={() => setEnd(null)} danger title={`${end?.state === "scheduled" ? "Cancel" : "End"} ${end?.name ?? "this promotion"}?`} action={end?.state === "scheduled" ? "Cancel promotion" : "End promotion"} busy={busy} onConfirm={() => void stop()}>{end?.state === "scheduled" ? "It won’t start. Everyone keeps paying your usual price." : "New guests pay your usual price from now on. Bookings already made keep the lower one."}</Confirm>
      </Page>
    </Ready>
  );
}

const WINDOW: Partial<Record<PromoKind, { label: string; min: number; max: number; start: number; one: string }>> = { early: { label: "How far ahead must they book?", min: 14, max: 180, start: 60, one: "day" }, last: { label: "How close to the visit?", min: 1, max: 14, start: 3, one: "day" }, long: { label: "How many nights?", min: 3, max: 28, start: 5, one: "night" } };
export function NewPromotionPage() {
  const asked = useParam("kind"), router = useRouter(), [leaving, go] = useTransition(), listings = useListings().filter((l) => l.status === "live" || l.status === "paused"), { promos: running, most, query } = usePromos(), rows = useListingRows(), { add } = usePromoVerbs(), { busy, error, run } = useSaving(), cash = LIVE ? formatMoney : money;
  const [kind, setKind] = useState<PromoKind>(asked && asked in PROMOS ? (asked as PromoKind) : "early"), [picked, setListing] = useState(""), listing = picked || (listings[0]?.id ?? ""), [off, setOff] = useState(10), [days, setDays] = useState<number | null>(null), [from, setFrom] = useState(TODAY), [to, setTo] = useState(addDays(TODAY, 60)), [name, setName] = useState("");
  const l = listings.find((x) => x.id === listing), code = useCodeFor()(listing), price = (l && fromPrice(l)) || 0, now = price * (1 - off / 100), w = WINDOW[kind], n = days ?? w?.start ?? 0, bad = to <= from;
  const clash = running.find((p) => p.listing === listing && p.state !== "ended" && p.from <= to && p.to >= from), seasons = l ? countryOf(l.country).seasons.filter((s) => s.to >= TODAY) : [];
  const save = async () => {
    const offer: NewOffer = { kind: kind.toUpperCase() as NewOffer["kind"], name: name.trim() || PROMOS[kind].name, listingId: listing, percent: off, days: w && n, startsOn: from, endsOn: to };
    if (await run(() => add(offer), from <= TODAY ? "Promotion is running" : `Promotion starts ${longDay(from)}`)) go(() => router.push("/grow/promotions"));
  };
  return (
    <Ready what="promotions" area="LISTING" level="EDIT" query={[rows, query]}>
      <Page back={{ to: "/grow/promotions", label: "Promotions" }} title="Create promotion">
        {!listings.length ? <Empty title="You need a live listing first" actions={<Btn to="/listings">Go to listings</Btn>}>Promotions change the price of something people can already book.</Empty> : (
          <Split aside={
            <section className="sell-price" aria-label="What travellers will see">
              <p className="k-soft">What travellers will see</p>
              <h2>{l && titleOf(l)}</h2>
              <p className="was"><span className="sr-only">Usual price </span><s>{cash(price, code)}</s></p>
              <p className="now"><span className="sr-only">Now </span>{cash(now, code)}</p>
              <p>{PROMOS[kind].say(n)}. {bad ? "" : `${LIVE ? "Booked " : ""}${dates(from, to)}.`}</p>
              <p className="k-soft">You give up {cash(price - now, code)} on each {l?.kind === "stay" ? "night" : "booking"} at your lowest price, before fees.</p>
            </section>
          }>
            <PickOne label="What kind" value={kind} onPick={(k) => { setKind(k); setDays(null); }} items={(Object.keys(PROMOS) as PromoKind[]).filter((k) => k !== "long" || l?.kind === "stay").map((k) => ({ id: k, title: PROMOS[k].name, note: PROMOS[k].line }))} />
            <Group title="Which listing"><PickOne label="Which listing" value={listing} onPick={(id) => { setListing(id); if (kind === "long") setKind("early"); }} items={listings.map((x) => ({ id: x.id, title: titleOf(x), note: kindName(x) }))} cols /></Group>
            <Group title="How much and when" note={LIVE ? "The dates are for booking. Somebody who books in time gets the lower price whenever they visit." : undefined}>
              <div className="sell-season"><Stepper label="Take off" value={off} min={5} max={most} onChange={setOff} say={(x) => `${x}%`} />{w && <Stepper label={w.label} value={n} min={w.min} max={w.max} onChange={setDays} say={(x) => plural(x, w.one)} />}</div>
              {(kind === "season" || kind === "quiet") && seasons.length > 0 && kind === "season" && <div className="k-acts mt-4">{seasons.map((s) => <Btn key={s.name} small kind="soft" onClick={() => { setFrom(s.from < TODAY ? TODAY : s.from); setTo(s.to); }}>{s.name}</Btn>)}</div>}
              <div className="k-two items-start mt-5"><Field label="Starts" type="date" min={TODAY} value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Ends" type="date" min={from} value={to} error={bad ? "End after it starts." : undefined} onChange={(e) => setTo(e.target.value)} /></div>
            </Group>
            <Field label="Name" hint={LIVE ? "Travellers see this beside the lower price." : "Only your team sees this."} maxLength={80} placeholder={PROMOS[kind].name} value={name} onChange={(e) => setName(e.target.value)} />
            {clash && <Notice tone="warn" title={`${clash.name} runs at the same time`}>Travellers get whichever takes more off. The two never add up.</Notice>}
            {off >= 40 && <Notice tone="warn" title={`${off}% is a lot to give away`}>Check that {cash(now, code)} still covers your costs and your BRDRS fee.</Notice>}
            <FormAlert message={error} />
            <div className="k-acts"><Btn disabled={bad || !l} busy={busy || leaving} onClick={() => void save()}>{from <= TODAY ? "Start promotion" : "Schedule promotion"}</Btn><Btn kind="soft" to="/grow/promotions">Cancel</Btn></div>
          </Split>
        )}
      </Page>
    </Ready>
  );
}

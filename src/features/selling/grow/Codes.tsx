"use client";
import { useState, useTransition } from "react";
import { redirect, useRouter } from "next/navigation";
import { Loaded } from "@/components/parts";
import { Btn, Empty, Field, FormAlert, Page, PickOne, Pills, Select, Status, Toggle } from "@/kit/kit";
import { useAddCode, useCodes, useStopCode, type NewPromoCode, type PromoCode } from "@/lib/api/grow";
import { useListingRows } from "@/lib/api/listings";
import { useMe } from "@/lib/api/me";
import type { Currency } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { addDays, joined, longDay, plural, TODAY } from "../lib";
import { titleOf, useListings } from "../listings/store";
import { dayOf, startOf } from "../messages/zone";
import { Confirm, Group, MoneyField, NumberField, Ready, Stepper } from "../ui";
import { useCodeFor, usePromos, worthOf } from "./store";

const SAY = { running: { name: "Running", tone: "good" }, scheduled: { name: "Scheduled", tone: "info" }, stopped: { name: "Stopped", tone: "plain" }, ended: { name: "Ended", tone: "plain" } } as const;

/** Codes people type when they pay. */
export function Codes() {
  const query = useCodes(), listings = useListings(), { timezone } = useMe().vendor, stop = useStopCode(), [ending, setEnding] = useState<PromoCode | null>(null);
  const about = (c: PromoCode) => [
    c.listingIds.length ? joined(c.listingIds.map((id) => listings.find((l) => l.id === id)).map((l) => (l ? titleOf(l) : "a listing you removed"))) : "All your listings",
    c.minSpend && c.currency && `when they spend ${formatMoney(c.minSpend, c.currency)} or more`,
    c.newOnly && "for a first booking on BRDRS",
  ].filter(Boolean).join(", ");
  const row = (c: PromoCode) => (
    <li key={c.id}>
      <b className="off">{c.kind === "PERCENT" ? `${c.value}%` : <span className="text-[18px]">{formatMoney(c.value, c.currency ?? undefined)}</span>}</b>
      <div><h3>{c.code}</h3><p>{about(c)}. {c.endsAt ? `Until ${longDay(addDays(dayOf(c.endsAt, timezone), -1))}.` : "No end date."}</p><p>{c.maxUses ? `Used ${c.used} of ${plural(c.maxUses, "time")}` : c.used ? `Used ${plural(c.used, "time")}` : "Not used yet"}{c.bookings > 0 && <>. <strong>{plural(c.bookings, "booking")}</strong> worth {worthOf(c.earned)}</>}</p></div>
      <Status tone={SAY[c.state].tone}>{SAY[c.state].name}</Status>
      {(c.state === "running" || c.state === "scheduled") && <div className="k-acts"><Btn small kind="ghost" onClick={() => setEnding(c)}>Stop</Btn></div>}
    </li>
  );
  return (
    <Group title="Promo codes" note="For your own customers, a partner or an event. Only people with the code pay less." action={<Btn small kind="soft" to="/grow/promotions/code">Create code</Btn>}>
      <Loaded query={query} what="your promo codes">{({ codes }) => (codes.length ? <ul className="sell-promos">{codes.map(row)}</ul> : <p className="k-soft">You haven’t made any yet.</p>)}</Loaded>
      <Confirm open={!!ending} onClose={() => setEnding(null)} danger title={`Stop ${ending?.code ?? "this code"}?`} action="Stop code" busy={stop.isPending} onConfirm={() => { if (ending) void tap(() => stop.mutateAsync(ending.id), "Code stopped").then(() => setEnding(null)); }}>Nobody can use it from now on, and you can’t start it again. Bookings already made keep the lower price.</Confirm>
    </Group>
  );
}

export function NewCodePage() {
  if (!LIVE) redirect("/grow/promotions");
  const router = useRouter(), [leaving, go] = useTransition(), rows = useListingRows(), all = useListings(), listings = all.filter((l) => l.status !== "removed"), { most } = usePromos(), { timezone } = useMe().vendor, save = useAddCode(), { busy, error, run } = useSaving();
  const [code, setCode] = useState(""), [kind, setKind] = useState<PromoCode["kind"]>("PERCENT"), [percent, setPercent] = useState(10), [amount, setAmount] = useState(0), [only, setOnly] = useState<string[]>([]), [last, setLast] = useState(""), [uses, setUses] = useState(0), [least, setLeast] = useState(0), [fresh, setFresh] = useState(false), [name, setName] = useState(""), [money, setMoney] = useState(""), [tried, setTried] = useState(false);
  // Money off is in one currency, so a code can't cover listings priced in another.
  const codeFor = useCodeFor(), covered = [...new Set((only.length ? only : listings.map((l) => l.id)).map(codeFor))], currency = (covered.includes(money) ? money : covered[0]) as Currency;
  const typed = code.trim().toUpperCase(), odd = !/^[A-Z0-9-]{4,24}$/.test(typed), none = kind === "FIXED" && !amount, gone = !!last && last < TODAY, mixed = only.length > 0 && covered.length > 1 && (kind === "FIXED" || least > 0);
  const submit = async () => {
    if (odd || none || gone || mixed) return setTried(true);
    const input: NewPromoCode = { code: typed, name: name.trim() || typed, kind, value: kind === "FIXED" ? amount : percent, currency: kind === "FIXED" || least ? currency : undefined, minSpend: least || undefined, listingIds: only, endsAt: last ? startOf(addDays(last, 1), timezone) : undefined, maxUses: uses || undefined, newOnly: fresh };
    if (await run(() => save.mutateAsync(input), `${typed} is ready to use`)) go(() => router.push("/grow/promotions"));
  };
  return (
    <Ready what="promotions" area="LISTING" level="EDIT" query={rows}>
      <Page narrow back={{ to: "/grow/promotions", label: "Promotions" }} title="Create promo code" intro="People type it when they pay. The discount comes out of your price.">
        {!listings.length ? <Empty title="You need a listing first" actions={<Btn to="/listings">Go to listings</Btn>}>A code takes money off something people can book.</Empty> : <>
          <div className="k-form"><Field label="Code" hint="4 to 24 letters and numbers, like LAGOS15." autoCapitalize="characters" autoComplete="off" maxLength={24} value={code} error={tried && odd ? "Use 4 to 24 letters and numbers, with no spaces." : undefined} onChange={(e) => setCode(e.target.value.toUpperCase())} /></div>
          <PickOne cols label="What it takes off" value={kind} onPick={setKind} items={[{ id: "PERCENT", title: "A percentage" }, { id: "FIXED", title: "An amount", note: "The same for everybody" }]} />
          {kind === "PERCENT" ? <div className="sell-season"><Stepper label="Take off" value={percent} min={5} max={most} onChange={setPercent} say={(n) => `${n}%`} /></div> : <div className="k-form"><MoneyField label="Take off" code={currency} value={amount} onChange={setAmount} error={tried && none ? "Say how much to take off." : undefined} /></div>}
          <Group title="Where it works" note={only.length ? undefined : "On all your listings, unless you pick some."}><Pills label="Listings" value={only} onPick={(id) => setOnly(only.includes(id) ? only.filter((x) => x !== id) : [...only, id])} items={listings.map((l) => ({ id: l.id, name: titleOf(l) }))} />{tried && mixed && <p role="alert" className="mt-3 text-(--bad)">Pick listings priced in the same currency.</p>}</Group>
          <Group title="Limits" note="Each person can use it once.">
            <div className="k-form">
              <div className="k-two items-start"><Field label="Last day" type="date" hint="Leave empty for no end date." min={TODAY} value={last} error={tried && gone ? "That day has gone." : undefined} onChange={(e) => setLast(e.target.value)} /><NumberField label="Uses in all" hint="Leave empty for no limit." value={uses} onChange={(n) => setUses(Math.min(n, 1_000_000))} /></div>
              <MoneyField label="Smallest spend" code={currency} hint="Leave empty for any amount." value={least} onChange={setLeast} />
              {!only.length && covered.length > 1 && (kind === "FIXED" || least > 0) && <Select label="Currency" hint="It works on listings priced in this one." value={currency} onChange={(e) => setMoney(e.target.value)}>{covered.map((c) => <option key={c}>{c}</option>)}</Select>}
              <Toggle title="Only for a first booking on BRDRS" on={fresh} onChange={setFresh} />
              <Field label="Name" hint="Only your team sees this." maxLength={80} placeholder={typed || "Friends of the hotel"} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </Group>
          <FormAlert message={error} />
          <div className="k-acts"><Btn busy={busy || leaving} onClick={() => void submit()}>Create code</Btn><Btn kind="soft" to="/grow/promotions">Cancel</Btn></div>
        </>}
      </Page>
    </Ready>
  );
}

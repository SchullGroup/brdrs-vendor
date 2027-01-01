"use client";
import { useState } from "react";
import { Check, ChevronRight, Circle } from "lucide-react";
import { useKitGo } from "@/kit/go";
import { Btn, FormAlert, Lines, Notice } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { hasCode } from "@/lib/api/client";
import { useListingActions } from "@/lib/api/listings";
import { useCan } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { addDays, day, longDay, money, plural, TODAY } from "../lib";
import { Confirm, Group, Progress, Split } from "../ui";
import { dayOf, unit, useDayEdits } from "./calendar-store";
import { ListingFrame, WithListing } from "./Frame";
import { changesLeft, codeOf, fromPrice, isEvent, isOut, policyOf, quality, STEPS, type Listing } from "./model";
import { titleOf, useEditListing } from "./store";

export const ManagePage = () => <WithListing>{(l) => <Manage l={l} />}</WithListing>;

/** What this kind of business wants to see first about the next few days. */
function Soon({ l }: { l: Listing }) {
  const edits = useDayEdits(l.id), code = codeOf(l);
  if (l.kind === "shop") return (
    <Group title="Stock" action={<Btn small kind="soft" to={`/listings/setup?id=${l.id}&step=products`}>Update stock</Btn>}>
      <ul className="sell-week">{l.products.map((p) => <li key={p.id} data-off={p.stock ? undefined : ""}><b>{p.name}</b><span>{p.stock ? `${p.stock} left` : "Sold out"}</span><em>{money(p.price, code)}</em></li>)}</ul>
    </Group>
  );
  if (isEvent(l)) return (
    <Group title={`${day(l.date)}, doors ${l.doors}`} action={<Btn small kind="soft" to={`/listings/calendar?id=${l.id}`}>Open calendar</Btn>}>
      <ul className="sell-week">{l.prices.map((p, i) => { const sold = LIVE ? (p.sold ?? 0) : Math.round(p.count * (i ? 0.42 : 0.71)); return <li key={p.id}><b>{p.name}</b><span>{sold} of {p.count} sold</span><em>{money(p.price, code)}</em><Progress done={sold} of={p.count} label={`${p.name} sold`} /></li>; })}</ul>
    </Group>
  );
  const days = Array.from({ length: 14 }, (_, i) => dayOf(l, addDays(TODAY, i), edits)).filter((d) => d.open || d.why !== "Not running").slice(0, 7);
  if (LIVE && !days.length) return null;
  return (
    <Group title="The next few days" action={<Btn small kind="soft" to={`/listings/calendar?id=${l.id}`}>Open calendar</Btn>}>
      <ul className="sell-week">{days.map((d) => <li key={d.iso} data-off={d.open ? undefined : ""}><b>{d.iso === TODAY ? "Today" : day(d.iso)}</b><span>{d.open ? `${d.total - d.booked} of ${d.total} ${unit(l, d.total)} left` : `Closed. ${d.why}`}</span>{l.kind === "stay" && <em>{money(d.price, code)}</em>}<Progress done={d.booked} of={d.total} label={`Booked on ${day(d.iso)}`} /></li>)}</ul>
    </Group>
  );
}

function Manage({ l }: { l: Listing }) {
  const q = quality(l), done = q.filter((x) => x.done).length, from = fromPrice(l), code = codeOf(l), can = useCan()("LISTING", "EDIT") && l.status !== "removed", { save } = useEditListing(l.id), { resume } = useListingActions(), [busy, setBusy] = useState(false), left = changesLeft(l), edits = LIVE && isOut(l) && !l.sentOn;
  const wake = async () => { setBusy(true); await tap(() => (LIVE ? resume(l.id) : save({ status: "live", pausedUntil: "" })), `${l.name} is live again`); setBusy(false); };
  return (
    <ListingFrame l={l} page="manage">
      {l.status === "removed" && <Notice tone="bad" title="BRDRS took this listing down" actions={<Btn small kind="white" to="/settings/support">Contact support</Btn>}>{l.facts?.removed} Travellers can’t see it or book it.</Notice>}
      {edits && left > 0 && <Notice tone="bad" title="Your edits need another look" actions={can && <Btn small kind="white" to={`/listings/changes?id=${l.id}`}>See the changes</Btn>}>Travellers still see the version from before. We asked for {plural(left, "change")} before the new one goes live.</Notice>}
      {edits && !left && l.facts?.waiting && <Notice tone="warn" title="You have edits travellers can’t see yet" actions={can && <Btn small kind="white" to={`/listings/setup?id=${l.id}&step=review`}>Send them for checking</Btn>}>They’re saved, but we need to check them before they go live.</Notice>}
      {(LIVE ? isOut(l) : l.status === "live") && l.sentOn && <Notice tone="warn" title="Your changes are being checked">Travellers still see the version from before. We’ll email you when the new one is live.</Notice>}
      {l.status === "checking" && <Notice tone="warn" title="We’re checking this listing" actions={can && <Btn small kind="white" to={`/listings/setup?id=${l.id}`}>Keep editing</Btn>}>Sent {longDay(l.sentOn)}. We’ll email you when it’s live, or if anything needs changing. {/* TODO(copy): how long a check takes. */}</Notice>}
      {l.status === "changes" && <Notice tone="bad" title="This listing needs changes" actions={can && <Btn small kind="white" to={`/listings/changes?id=${l.id}`}>See the changes</Btn>}>It goes live once they’re done and we’ve had another look.</Notice>}
      {l.status === "paused" && <Notice title={l.pausedUntil ? `Paused until ${longDay(l.pausedUntil)}` : "Paused"} actions={can && <Btn small kind="white" busy={busy} onClick={wake}>Turn it back on</Btn>}>Travellers can’t see it or book it. Bookings you already have still stand.</Notice>}
      <Split aside={
        <>
          <Group title="Quality" note={`${done} of ${q.length} done`}>
            <Progress done={done} of={q.length} label="Quality checks done" />
            <ul className="sell-checks">{q.map((x) => <li key={x.id} data-done={x.done ? "" : undefined}>{x.done || !can ? <>{x.done ? <Check aria-hidden /> : <Circle aria-hidden />}<span><b>{x.title}</b>{!x.done && <small>{x.note}</small>}</span></> : <KitLink to={`/listings/setup?id=${l.id}&step=${x.step}`}><Circle aria-hidden /><span><b>{x.title}</b><small>{x.note}</small></span><ChevronRight aria-hidden className="go" /></KitLink>}</li>)}</ul>
          </Group>
          {can && l.status !== "draft" && l.status !== "checking" && l.status !== "changes" && <Group title="Take a break"><p className="k-soft mb-4 leading-relaxed">Hide it for a while without losing reviews or photos.</p><Btn kind="soft" to={`/listings/pause?id=${l.id}`}>{l.status === "paused" ? "Change the pause" : "Pause this listing"}</Btn></Group>}
        </>
      }>
        {(!LIVE || isOut(l)) && <Soon l={l} />}
        <Group title="At a glance">
          <Lines rows={[
            { label: "Price", value: from ? `From ${money(from, code)}${l.kind === "stay" ? " a night" : ""}` : "Not set" },
            ...(l.kind === "stay" ? [{ label: "Rooms", value: l.rooms.map((r) => (r.count > 1 ? `${r.name} (${r.count})` : r.name)).join(", ") }, { label: "Shortest stay", value: plural(l.minNights, "night") }] : []),
            ...(l.kind === "restaurant" ? [{ label: "Tables", value: plural(l.tables.reduce((n, t) => n + t.count, 0), "table") }, { label: "Sittings", value: l.sittings.map((s) => s.name).join(", ") }] : []),
            ...(l.kind === "experience" && !isEvent(l) ? [{ label: "Starts", value: l.times.join(", ") || "Not set" }, { label: "Group size", value: `Up to ${l.capacity}` }] : []),
            ...(l.kind === "transport" ? [{ label: "Vehicles", value: l.vehicles.map((v) => v.name).join(", ") || "None yet" }] : []),
            { label: "If someone cancels", value: policyOf(l.policy)?.name ?? "Not set" },
          ]} />
        </Group>
        {can && <Group title="Edit a part of it" note={LIVE ? (isOut(l) ? "New words, photos and addresses are checked before travellers see them. Prices, rooms, rules and dates change straight away." : undefined) : l.status === "live" ? "Changes to a live listing are checked again before travellers see them." : undefined}>
          <div className="k-bar">{STEPS[l.kind].slice(0, -1).map((s) => <KitLink key={s.id} to={`/listings/setup?id=${l.id}&step=${s.id}`} className="k-pill">{s.name}</KitLink>)}</div>
        </Group>}
        {LIVE && <More l={l} />}
      </Split>
    </ListingFrame>
  );
}

/** Copying it, and taking it off sale for good. */
function More({ l }: { l: Listing }) {
  const go = useKitGo(), can = useCan(), { copy, remove } = useListingActions(), [copying, setCopying] = useState(false), { busy, error, run, clear } = useSaving();
  const [open, setOpen] = useState(false), [keep, setKeep] = useState(false), out = isOut(l), may = l.status !== "removed" && can("LISTING", out ? "FULL" : "EDIT");
  const again = async () => {
    setCopying(true);
    await tap(async () => go(`/listings/setup?id=${(await copy(l.id)).id}`), "Copied. This one is a new draft.");
    setCopying(false);
  };
  const drop = () => run(async () => {
    try { await remove(l.id, keep, () => go("/listings")); }
    // They have to say they'll look after the people already coming.
    catch (e) { if (hasCode(e, "HAS_BOOKINGS")) setKeep(true); throw e; }
  }, out ? `${titleOf(l)} is off sale` : `${titleOf(l)} was deleted`);
  if (!can("LISTING", "EDIT")) return null;
  return (
    <Group title="Copy or remove it">
      <div className="k-acts"><Btn kind="soft" busy={copying} onClick={again}>Make a copy</Btn>{may && <Btn kind="soft" onClick={() => { clear(); setKeep(false); setOpen(true); }}>{out ? "Take it down for good" : "Delete it"}</Btn>}</div>
      {!may && out && <p className="k-soft mt-3">Only the owner can take a live listing down.</p>}
      <Confirm open={open} onClose={() => setOpen(false)} title={out ? "Take this listing down?" : "Delete this listing?"} action={keep ? "Take it down, keep the bookings" : out ? "Take it down" : "Delete it"} danger busy={busy} onConfirm={drop}>
        <p>{out ? `Travellers won’t find ${titleOf(l)} any more, and you can’t bring it back. To hide it for a while, pause it instead.` : `${titleOf(l)} and its photos are deleted for good.`}</p>
        <div className="mt-4"><FormAlert message={error} /></div>
      </Confirm>
    </Group>
  );
}

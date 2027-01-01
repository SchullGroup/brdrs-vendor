"use client";
/* Handing a business to someone else, or closing it. */
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Btn, Field, FormAlert, Lines, Loading, Notice, Outcome, Page, RowLink } from "@/kit/kit";
import { bookingHref } from "@/components/bookings/status";
import { addDays, day } from "@/features/selling/lib";
import { useAcrossBookings, useAcrossPayouts } from "@/lib/api/across";
import { useTransferActions } from "@/lib/api/businesses";
import { useMe } from "@/lib/api/me";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { useOpenBusiness } from "./all";
import { dropBusiness, isApplication, isOpen, SAMPLES, setMoving, type Business } from "./businesses";
import { countryOf, typeOf } from "./data";
import { OwnerOnly, WithBusiness } from "./owner-only";
import { Photo, Tick } from "./parts";

/* ---------- Transfer ---------- */
export const Transfer = LIVE ? RealTransfer : PracticeTransfer;
function RealTransfer() {
  const params = useSearchParams(), token = params.get("token"), router = useRouter();
  // The email's link belongs to somebody who may have no account, so it has a page of its own outside the portal.
  useEffect(() => { if (token) router.replace(`/join/transfer?token=${encodeURIComponent(token)}`); }, [token, router]);
  if (token) return <Loading>Opening your offer…</Loading>;
  return <OwnerOnly to="hand a business on" of={params.get("id")}><WithBusiness>{(b) => (isApplication(b) ? <Outcome mood="lost" title="It isn't on BRDRS yet" actions={<Btn to={`/status?business=${b.id}`}>See where it is</Btn>}>You can hand {b.name} over once it&apos;s approved.</Outcome> : b.moving ? <Waiting b={b} to={b.moving} /> : <Hand b={b} />)}</WithBusiness></OwnerOnly>;
}
function PracticeTransfer() {
  const show = useSearchParams().get("show");
  if (show === "offered") return <Offered b={SAMPLES[1]} />;
  if (show === "accepted") return <Outcome mood="happy" title="It's theirs now" actions={<Btn to="/businesses">See your businesses</Btn>}>{SAMPLES[1].name} belongs to Kojo Mensah. You&apos;ll still be paid for every guest who came before today.</Outcome>;
  if (show === "declined") return <Outcome mood="oops" title="Kojo said no" actions={<><Btn to={`/businesses/transfer?id=${SAMPLES[1].id}`}>Ask someone else</Btn><Btn kind="soft" to="/businesses">Keep it</Btn></>}>{SAMPLES[1].name} is still yours, and nothing about it has changed.</Outcome>;
  return <OwnerOnly to="hand a business on"><WithBusiness>{(b) => (b.moving || show === "waiting" ? <Waiting b={b} to={b.moving ?? { name: "Kojo Mensah", email: "kojo@example.com" }} /> : <Hand b={b} />)}</WithBusiness></OwnerOnly>;
}

function Hand({ b }: { b: Business }) {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [sure, setSure] = useState(false), [tried, setTried] = useState(false), { ask } = useTransferActions(b.id), { busy, error, run } = useSaving();
  const bad = { name: name.trim() ? undefined : "Add their name.", email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Add the email they use, or will use, on BRDRS.", sure: sure ? undefined : "Tick the box to carry on." };
  const send = async (e: FormEvent) => { e.preventDefault(); setTried(true); const to = { name: name.trim(), email: email.trim() }; if (!Object.values(bad).some(Boolean) && (await run(async () => (LIVE ? ask(to) : setMoving(b.id, to)), "Transfer sent"))) scrollTo(0, 0); };
  return (
    <Page back={{ to: `/businesses/manage?id=${b.id}`, label: b.name }} title={`Who's taking over ${b.name}?`} intro="They'll get an email asking them to accept. Until they do, nothing changes and you can cancel.">
      <form className="grid max-w-4xl gap-11" onSubmit={send} noValidate>
        <div className="k-two"><Field label="Their name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} error={tried ? bad.name : undefined} /><Field label="Their email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={tried ? bad.email : undefined} /></div>
        {/* TODO(copy): confirm with BRDRS exactly what moves, and whether the new owner is reviewed first. */}
        <div className="j-deal"><section><h2>Goes with it</h2><ul><li>The page, photos and reviews.</li><li>Every booking still to come.</li><li>Messages with those guests.</li></ul></section><section><h2>Stays with you</h2><ul><li>Money for guests who&apos;ve already been.</li><li>Your past statements.</li><li>Your ID and your bank details. They add their own.</li></ul></section></div>
        <Tick id="hand-over" on={sure} onChange={setSure} error={tried ? bad.sure : undefined}>I own {b.name}, and I want to hand it over. Once they accept, I can&apos;t take it back.</Tick>
        <FormAlert message={error} />
        <div className="k-acts"><Btn type="submit" busy={busy}>Ask them to accept</Btn><Btn kind="soft" to={`/businesses/manage?id=${b.id}`}>Not now</Btn></div>
      </form>
    </Page>
  );
}
const Waiting = ({ b, to }: { b: Business; to: NonNullable<Business["moving"]> }) => {
  const actions = useTransferActions(b.id), [busy, setBusy] = useState(false);
  const act = async (action: () => Promise<unknown>, said: string) => { setBusy(true); await tap(action, said); setBusy(false); };
  const again = () => act(async () => { if (LIVE) await actions.again(to.id!); }, `Sent again to ${to.email}`);
  const cancel = () => act(async () => { if (LIVE) await actions.cancel(to.id!); else setMoving(b.id, undefined); }, "Transfer cancelled");
  return <Outcome mood="waiting" title={`Waiting for ${to.name.split(" ")[0]}`} actions={<><Btn busy={busy} onClick={() => void again()}>Send it again</Btn><Btn kind="soft" disabled={busy} onClick={() => void cancel()}>Cancel the transfer</Btn></>} below={<Lines rows={[{ label: "Business", value: b.name }, { label: "New owner", value: to.name }, { label: "Asked at", value: to.email }]} />}>We&apos;ve emailed {to.email}. {b.name} stays yours, and stays open, until they accept.</Outcome>;
};

/** What the new owner sees when they open the email. */
function Offered({ b }: { b: Business }) {
  const { user } = useMe(), [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  if (answer === "yes") return <Outcome mood="happy" title={`Welcome to ${b.name}`} actions={<><Btn to="/payments/payout-settings">Add my payout details</Btn><Btn kind="soft" to="/businesses">See my businesses</Btn></>}>It&apos;s yours. Before the next payout, add the account you want the money to go to.</Outcome>;
  if (answer === "no") return <Outcome mood="asleep" title="You've said no" actions={<Btn kind="soft" to="/businesses">See my businesses</Btn>}>We&apos;ve told the owner. {b.name} stays with them.</Outcome>;
  return (
    <div className="grid gap-9">
      <div className="j-cover min-h-[clamp(380px,48vw,540px)]!"><Photo src={b.img} sizes="(max-width: 1023px) 100vw, 1160px" eager /><h1 tabIndex={-1}>{b.name} could be yours</h1><p>Femi Ajayi wants to hand it to you, {user.firstName}.</p></div>
      <div className="grid gap-x-16 gap-y-9 lg:grid-cols-2"><Lines rows={[{ label: "What it is", value: typeOf(b.type).name }, { label: "Where", value: `${b.city}, ${countryOf(b.country).name}` }, { label: "Bookings to come", value: "3" }, { label: "Reviews", value: "Come with it" }]} /><div className="grid content-start gap-5"><p className="j-lead">Say yes and you take on its page, its reviews and the bookings already made. BRDRS will ask for your payout details and any documents in your name.</p><div className="k-acts"><Btn onClick={() => setAnswer("yes")}>Accept {b.name}</Btn><Btn kind="soft" onClick={() => setAnswer("no")}>No, thank you</Btn></div></div></div>
    </div>
  );
}

/* ---------- Remove ---------- */
/** The demo's. For real a business is paused or closed from its own settings. */
export const Remove = LIVE ? RealRemove : PracticeRemove;
function RealRemove() {
  const open = useOpenBusiness();
  return <OwnerOnly to="remove a business" of={useSearchParams().get("id")}><WithBusiness>{(b) => <Outcome mood="asleep" title={`Close ${b.name}?`} actions={isApplication(b) ? <Btn to={`/status?business=${b.id}`}>See where it is</Btn> : <><Btn onClick={() => open(b.id, "/settings/close")}>Pause or close it</Btn><Btn kind="soft" to={`/businesses/manage?id=${b.id}`}>Keep it</Btn></>}>{isApplication(b) ? "It isn't on BRDRS yet. You can withdraw the application instead." : "You can pause it for a while, or close it for good. Your other businesses stay as they are."}</Outcome>}</WithBusiness></OwnerOnly>;
}
function PracticeRemove() {
  // Kept here because the business has gone from the list by the time this shows.
  const params = useSearchParams(), show = params.get("show"), [closed, setClosed] = useState<{ id: string; name: string } | null>(null);
  const gone = closed && closed.id === params.get("id") ? closed.name : "";
  if (gone || show === "removed") return <Outcome mood="asleep" title={`${gone || SAMPLES[3].name} is closed`} actions={<Btn to="/businesses">See your businesses</Btn>}>It&apos;s off BRDRS and nobody can book it. Your other businesses haven&apos;t changed.</Outcome>;
  return <OwnerOnly to="remove a business"><WithBusiness>{(b) => <Close b={b} clear={show === "ready"} onGone={() => { setClosed({ id: b.id, name: b.name }); dropBusiness(b.id); }} />}</WithBusiness></OwnerOnly>;
}

function Close({ b, clear, onGone }: { b: Business; clear: boolean; onGone: () => void }) {
  const router = useRouter(), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), open = useOpenBusiness(), { today, memberships } = useMe();
  const ids = !clear && isOpen(b.standing) && memberships.some((m) => m.vendorId === b.id) ? [b.id] : [], coming = useAcrossBookings(ids, today, addDays(today, 365)), money = useAcrossPayouts(ids);
  const bookings = coming.bookings, owed = money.each.flatMap((e) => e.data.payouts.filter((p) => p.status !== "COMPLETED" && !p.sentAgainIn));
  const back = { to: `/businesses/manage?id=${b.id}`, label: b.name };
  if (coming.isPending || money.isPending) return <Loading>Checking bookings and money…</Loading>;
  if (coming.isError || money.isError) return <Page back={back} title={`We can’t check ${b.name} right now`} narrow><Notice tone="bad" title="Something didn’t load" actions={<Btn small kind="white" onClick={() => { coming.refetch(); money.refetch(); }}>Try again</Btn>}>We need to see its bookings and money before you can close it.</Notice></Page>;
  if (bookings.length || owed.length) return (
    <Page back={back} title={`${b.name} can't close yet`} intro="People are counting on it. Sort these first, then come back here." narrow>
      {bookings.length > 0 && <section><h2 className="k-h2 mb-1">{bookings.length === 1 ? "1 booking to honour or cancel" : `${bookings.length} bookings to honour or cancel`}</h2><div className="j-links">{bookings.map((x) => <RowLink key={x.id} onClick={() => open(b.id, bookingHref(x))} title={x.guestName} note={x.reference} end={<span className="k-soft">{day(x.date)}</span>} />)}</div></section>}
      {owed.length > 0 && <section><h2 className="k-h2 mb-1">Money still on its way to you</h2><div className="j-links">{owed.map((x) => <RowLink key={x.id} onClick={() => open(b.id, x.status === "FAILED" ? "/payments/fix" : `/payments/payouts?id=${x.id}`)} title={formatMoney(x.netAmount, x.currency)} note={x.status === "FAILED" ? "It came back. Check the bank details" : `For ${day(x.periodStart)} to ${day(x.periodEnd)}`} />)}</div></section>}
      <Notice title="Only need a break?">Close your dates for as long as you like. Your page and reviews will be waiting.</Notice>
      <div className="k-acts"><Btn kind="soft" to="/bookings/availability">Close my dates</Btn><Btn kind="soft" to={`/businesses/transfer?id=${b.id}`}>Transfer it instead</Btn></div>
    </Page>
  );
  const close = (e: FormEvent) => { e.preventDefault(); setBusy(true); setTimeout(onGone, 900); };
  return (
    <Page back={back} title={`Close ${b.name} for good?`} intro="Its page comes down and its reviews go with it. This can't be undone. Statements stay with you." narrow>
      <form className="k-form" onSubmit={close}><Field label={`Type ${b.name} to confirm`} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /><div className="k-acts mt-2"><Btn kind="danger" type="submit" busy={busy} disabled={typed.trim().toLowerCase() !== b.name.toLowerCase()}>{busy ? "Removing" : `Remove ${b.name}`}</Btn><Btn kind="soft" onClick={() => router.push(back.to)}>Keep it</Btn></div></form>
    </Page>
  );
}

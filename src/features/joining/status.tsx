"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck, Camera, Check, PenLine, Share2 } from "lucide-react";
import { Btn, Lines, Notice, RowLink, Status, Table, TextArea, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { Mascot } from "@/kit/Mascot";
import { toast } from "@/kit/toast";
import { addDays } from "@/features/selling/lib";
import { useAcrossBookings, useAcrossPayouts } from "@/lib/api/across";
import { useCan, useMe } from "@/lib/api/me";
import { cameBack } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { useOpenBusiness } from "./all";
import { findBusiness, LOOK, SAMPLES, setStanding, useBusinesses, type Business, type Standing } from "./businesses";
import { CONTACT, countryOf, day, PAPERS } from "./data";
import { DocRow, readable } from "./documents";
import type { Doc, Problems } from "./draft";
import { Photo, useFreshPage } from "./parts";
import { DirectPayout, PartnerForm, type PayDraft } from "./payouts";

type View = Standing | "appeal";
type Props = { b: Business; move: (to: Standing) => void; email: string };

/** Where one business stands with BRDRS. `?show=` opens any state for reviewing; without it, the page follows the business. */
export function StatusPage() {
  const router = useRouter(), params = useSearchParams(), list = useBusinesses(), me = useMe();
  const id = params.get("business"), show = params.get("show") as View | null;
  const b = findBusiness(list, id) ?? findBusiness(list, me.vendor.id) ?? { ...SAMPLES[0], id: me.vendor.id, name: me.vendor.name, standing: me.vendor.status === "PENDING" ? "under-review" : "live" };
  const view: View = show && show in VIEWS ? show : b.standing;
  const move = (to: Standing) => { setStanding(b.id, to); router.push(`/status?business=${b.id}${findBusiness(list, b.id) ? "" : `&show=${to}`}`); };
  useFreshPage(view + b.id);
  const Body = VIEWS[view];
  return <Body key={view + b.id} b={b} move={move} email={me.user.email} />;
}

/* ---------- Pieces ---------- */
const pim = (b: Business) => (countryOf(b.country).mash ? "mash" : "detty") as "mash" | "detty";
const Title = ({ b, standing, title, children }: { b: Business; standing: Standing; title: string; children: ReactNode }) => <header className="j-title"><Status tone={LOOK[standing].tone}>{`${b.name}: ${LOOK[standing].label.toLowerCase()}`}</Status><h1 tabIndex={-1}>{title}</h1><p>{children}</p></header>;
const Meanwhile = ({ title = "While you wait" }: { title?: string }) => (
  <section><h2 className="k-h2 mb-2">{title}</h2><div className="j-links">
    <RowLink to="/listings" icon={<PenLine aria-hidden className="size-6 text-(--ink)" />} title="Write your listing" note="It stays a draft until you're approved." />
    <RowLink to="/listing/photos" icon={<Camera aria-hidden className="size-6 text-(--ink)" />} title="Add photos" note="Your own, taken in daylight if you can." />
    <RowLink to="/bookings/availability" icon={<CalendarCheck aria-hidden className="size-6 text-(--ink)" />} title="Open your dates" note="So guests can book the day you go live." />
  </div></section>
);
/** What the reviewer wrote. */
const Said = ({ children }: { children: ReactNode }) => <figure className="grid gap-3"><blockquote className="j-quote">{children}</blockquote><small className="k-soft">From the BRDRS review team</small></figure>;
const Effects = ({ rows }: { rows: [string, string][] }) => <ul className="j-effects">{rows.map(([name, what]) => <li key={name}><b>{name}</b><p>{what}</p></li>)}</ul>;

/* ---------- Under review ---------- */
function Reviewing({ b, email, again }: Props & { again?: boolean }) {
  return (
    <div className="j-split">
      <div className="grid gap-12">
        <Title b={b} standing="under-review" title={again ? "Got it. We're reading it again" : "We're reading it now"}>We&apos;ll email {email} as soon as there&apos;s a decision, and it&apos;ll show here too. There&apos;s nothing you need to do.</Title>
        {/* TODO(copy): add the expected review time once BRDRS confirms it. */}
        <section><h2 className="k-h2 mb-6">What happens now</h2><Timeline items={[
          { state: "done", title: again ? "You sent your changes" : "You sent your application", note: day(b.sent ?? "2026-12-27") },
          { state: "now", title: again ? "We check what you changed" : "We check your details and documents", note: again ? "The rest doesn't need looking at twice." : "If something's missing, we'll say exactly what." },
          { title: "You hear from us", note: "Approved, or one more thing to fix." },
        ]} /></section>
      </div>
      <aside className="grid gap-10"><div className="justify-self-center"><Mascot mood="waiting" size={230} world={pim(b)} /></div><Meanwhile /></aside>
    </div>
  );
}

/* ---------- Action needed ---------- */
const FIRST_TRY: Doc = { state: "blurry", name: "IMG_2041.jpg" };
function ActionNeeded({ b, move }: Props) {
  const [doc, setDoc] = useState<Doc>(FIRST_TRY), [link, setLink] = useState(""), [saved, setSaved] = useState(false), [busy, setBusy] = useState(false);
  const fixed = Number(readable(doc)) + Number(saved);
  const resend = () => { setBusy(true); setTimeout(() => { move("resent"); toast("Sent again"); }, 900); };
  return (
    <div className="j-split">
      <div className="grid gap-10">
        <Title b={b} standing="action-needed" title="Two small things and you're there">Everything else is fine. Fix these and send it again; you won&apos;t lose your place or fill anything in twice.</Title>
        <ul className="j-docs"><DocRow name={PAPERS.id.name} ask={PAPERS.id.ask} doc={doc} onDoc={setDoc} note={doc.name === FIRST_TRY.name ? "We can't read the expiry date. Take it again near a window, with all four corners showing." : undefined} /></ul>
        <section className="grid gap-4">
          <div className="flex items-center gap-3"><h2 className="k-h2">The name on your registration</h2>{saved && <Status tone="good">Answered</Status>}</div>
          <Said>Your certificate says &ldquo;Sample Hospitality Ltd&rdquo; and your page says &ldquo;{b.name}&rdquo;. How are they connected?</Said>
          {saved ? <p className="leading-relaxed">{link} <button type="button" className="k-link -my-3 ml-2 cursor-pointer py-3" onClick={() => setSaved(false)}>Change</button></p>
            : <form className="k-form" onSubmit={(e) => { e.preventDefault(); if (link.trim().length > 9) setSaved(true); }}><TextArea label="Your answer" hint="One line is plenty: “It's our company name, and we trade as …”" value={link} onChange={(e) => setLink(e.target.value)} /><div><Btn type="submit" kind="soft" disabled={link.trim().length < 10}>Save my answer</Btn></div></form>}
        </section>
        <div className="flex flex-wrap items-center gap-4"><Btn onClick={resend} busy={busy} disabled={fixed < 2}>{busy ? "Sending" : "Send it again"}</Btn><span className="k-soft" aria-live="polite">{fixed === 2 ? "Both fixed." : `${fixed} of 2 fixed`}</span></div>
      </div>
      <aside className="grid gap-8"><div className="justify-self-center max-[999px]:hidden"><Mascot mood="looking" size={210} world={pim(b)} /></div><section><h2 className="k-h2 mb-3">Already checked</h2><Lines rows={[{ label: "Business details", value: "Fine" }, { label: "Payout details", value: "Fine" }, { label: "The agreement", value: "Signed" }]} /></section><p className="k-soft leading-relaxed">Not sure what we mean? <a href={CONTACT} className="k-link">Ask us</a></p></aside>
    </div>
  );
}

/* ---------- Approved ---------- */
function Approved({ b }: Props) {
  const share = async () => { try { await navigator.clipboard.writeText(`https://example.com/places/${b.id}`); toast("Link copied"); } catch { toast("We couldn't copy the link. Open your listing and copy it from there."); } };
  return (
    <div className="grid gap-12">
      <section className="j-live"><Photo src={b.img} sizes="(max-width: 1023px) 100vw, 1160px" eager /><Mascot mood="happy" size={280} world={pim(b)} /><h1 tabIndex={-1}>You&apos;re live</h1><p>{b.name} is open to travellers from today. Well done for getting it all in.</p><div className="k-acts"><Btn kind="white" to="/listing/preview">View my listing</Btn><Btn kind="soft" onClick={share}><Share2 aria-hidden />Copy my link</Btn></div></section>
      <section><h2 className="j-h2 mb-6">Getting the first booking</h2><ul className="j-effects j-tips">
        <li><b>Open your dates</b><p>Guests can only book days you&apos;ve opened. Start with the next three months, and any Carnival or December dates you can take.</p><Btn kind="soft" small to="/bookings/availability">Open my dates</Btn></li>
        <li><b>Tell people you know</b><p>Send your link to past guests and ask them to come back. They&apos;ll book the same way everyone else does.</p><Btn kind="soft" small onClick={share}>Copy my link</Btn></li>
        <li><b>Answer the first message</b><p>Say hello, answer the question and offer a date. Save the reply, because you&apos;ll need it again.</p><Btn kind="soft" small to="/messages/replies">Write a reply</Btn></li>
      </ul></section>
    </div>
  );
}
/** Its payouts, if this person belongs to it. A business only added here has none yet. */
const usePayoutsOf = (b: Business) => { const mine = useMe().memberships.some((m) => m.vendorId === b.id), can = useCan()("PAYMENTS"); return useAcrossPayouts(mine && can ? [b.id] : []).each[0]?.data; };
const useCameBack = (b: Business) => cameBack(usePayoutsOf(b));
/** The page once the excitement is over: everything BRDRS holds on this business. */
function InOrder({ b }: Props) {
  const back = useCameBack(b), open = useOpenBusiness();
  return (
    <div className="j-split">
      <div className="grid gap-9"><Title b={b} standing="live" title={back ? "You're live, with one thing to fix" : "Everything's in order"}>{back ? "Guests can find and book you. The bank sent one payout back, and only you can put that right." : `${b.name} is live and BRDRS needs nothing from you.`}</Title>
        {back && <Notice tone="bad" title={`${formatMoney(back.netAmount, back.currency)} came back`} actions={<Btn small kind="white" onClick={() => open(b.id, "/payments/fix")}>Fix the account</Btn>}>Check the bank details and it goes out again with the next payout.</Notice>}
        <Lines rows={[{ label: "Your ID", value: "Accepted" }, { label: "Business registration", value: "Accepted" }, { label: "Public liability insurance", value: "Until Thu 30 Sep 2027" }, { label: "Paid to", value: b.paid }, { label: "Agreement", value: "Signed" }]} />
        <div className="k-acts"><Btn kind="soft" to={`/businesses/manage?id=${b.id}`}>Manage this business</Btn><Btn kind="ghost" to="/listing/verification">See my documents</Btn></div>
      </div>
      <div className="j-seg max-[999px]:hidden"><Photo src={b.img} sizes="420px" eager /></div>
    </div>
  );
}

/* ---------- Not approved, and appeals ---------- */
function NotApproved({ b }: Props) {
  return (
    <div className="j-split">
      <div className="grid gap-10">
        <Title b={b} standing="not-approved" title="We can't approve this one yet">It isn&apos;t live, and nobody can see or book it. Here&apos;s why, and what you can do.</Title>
        <Said>The registration number on your certificate belongs to a business at a different address, and we couldn&apos;t find a link between the two.</Said>
        <section className="grid gap-4"><h2 className="k-h2">If we&apos;ve got it wrong</h2><p className="k-soft max-w-[58ch] leading-relaxed">Tell us what we missed and add anything that shows it: a newer certificate, a lease, a letter from your registry. We&apos;ll look again.</p><div className="k-acts"><Btn to={`/status?business=${b.id}&show=appeal`}>Ask us to look again</Btn><Btn kind="soft" href={CONTACT}>Write to us instead</Btn></div></section>
        <section className="grid gap-2"><h2 className="k-h2">If we&apos;ve got it right</h2><p className="k-soft max-w-[58ch] leading-relaxed">Update your registration first, then <KitLink to="/join?show=new" className="k-link">apply again</KitLink>. Your other businesses on BRDRS aren&apos;t affected.</p></section>
      </div>
      <div className="justify-self-center max-[999px]:row-start-1"><Mascot mood="oops" size={230} world={pim(b)} /></div>
    </div>
  );
}
function Appeal({ b, move }: Props) {
  const [why, setWhy] = useState(""), [doc, setDoc] = useState<Doc>(), [tried, setTried] = useState(false), [busy, setBusy] = useState(false);
  const short = why.trim().length < 20;
  const send = (e: FormEvent) => { e.preventDefault(); setTried(true); if (short) return; setBusy(true); setTimeout(() => move("appeal-sent"), 900); };
  return (
    <form className="grid max-w-3xl gap-9" onSubmit={send} noValidate>
      <Title b={b} standing="not-approved" title="What did we miss?">Write it the way you&apos;d say it. Start with what we got wrong, then what shows it.</Title>
      <TextArea label="What we should know" rows={7} value={why} onChange={(e) => setWhy(e.target.value)} error={tried && short ? "Write a sentence or two so we know what to look at." : undefined} hint="We moved in March, and the registry still shows the old address…" />
      <ul className="j-docs"><DocRow name="Something that shows it" ask="Optional. A certificate, lease, bill or letter." doc={doc} onDoc={setDoc} /></ul>
      <div className="k-acts"><Btn type="submit" busy={busy}>{busy ? "Sending" : "Send my appeal"}</Btn><Btn kind="soft" to={`/status?business=${b.id}&show=not-approved`}>Not now</Btn></div>
    </form>
  );
}
function AppealSent({ b, email }: Props) {
  return (
    <div className="j-split">
      <div className="grid gap-11"><Title b={b} standing="appeal-sent" title="We'll look at it again">Your appeal is with us. We&apos;ll email {email} when it&apos;s decided, either way.</Title>
        {/* TODO(copy): add how long appeals take, and who decides them, once BRDRS confirms. */}
        <section><h2 className="k-h2 mb-6">Where it is</h2><Timeline items={[{ state: "done", title: "First decision", note: "Not approved" }, { state: "done", title: "You asked us to look again" }, { state: "now", title: "We read what you sent", note: "Along with everything in your first application." }, { title: "A final answer" }]} /></section>
        <div><Btn kind="soft" href={CONTACT}>Add something I forgot</Btn></div>
      </div>
      <div className="justify-self-center"><Mascot mood="waiting" size={230} world={pim(b)} /></div>
    </div>
  );
}
function AppealApproved({ b }: Props) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[7fr_5fr]">
      <div className="grid gap-9"><Title b={b} standing="appeal-approved" title="You were right. You're live">We looked again and we&apos;ve changed our decision. {b.name} is open to travellers now, and the first decision no longer counts against it.</Title><Said>The new certificate shows the move to your current address. That settles it. Welcome.</Said><div className="k-acts"><Btn to="/listing/preview">View my listing</Btn><Btn kind="soft" to="/bookings/availability">Open my dates</Btn></div></div>
      <div className="j-seg grid min-h-110! place-items-center"><Photo src={b.img} sizes="(max-width: 1023px) 100vw, 480px" eager /><span className="absolute inset-0 bg-black/50" /><span className="relative"><Mascot mood="happy" size={230} world={pim(b)} /></span></div>
    </div>
  );
}
/* TODO(copy): confirm that an appeal is final, and that a new application is allowed afterwards. */
function AppealDeclined({ b }: Props) {
  return (
    <div className="grid max-w-3xl gap-10">
      <Title b={b} standing="appeal-declined" title="Our answer is still no">We read everything you sent. This decision is final for this application, and here&apos;s the reason.</Title>
      <Said>The lease you sent ended in 2024, and the registry still lists the business as closed.</Said>
      <section><h2 className="k-h2 mb-2">What would change it</h2><Effects rows={[["An open registration", "One the registry shows as active, at the address on your page."], ["A lease or title", "In your name or the business's name, covering today."]]} /></section>
      <div className="k-acts"><Btn to="/join?show=new">Start a new application</Btn><Btn kind="soft" href={CONTACT}>Talk to someone</Btn></div>
    </div>
  );
}

/* ---------- Paused: serious, so no Pim ---------- */
function Paused({ b, move }: Props) {
  const { today, memberships } = useMe(), open = useOpenBusiness(), coming = useAcrossBookings(memberships.some((m) => m.vendorId === b.id) ? [b.id] : [], today, addDays(today, 90)).bookings.filter((x) => x.status === "CONFIRMED");
  const [doc, setDoc] = useState<Doc>(), [busy, setBusy] = useState(false);
  return (
    <div className="grid max-w-4xl gap-11">
      <Title b={b} standing="paused" title={`${b.name} is paused`}>New bookings are off for now. This is why, what it changes, and what sorts it out.</Title>
      <Notice tone="bad" title="Your business registration ran out on Sat 12 Dec 2026">BRDRS can only send guests to a registered business. Send the renewed certificate and we can open you again.</Notice>
      {/* TODO(copy): confirm with BRDRS what a pause does to bookings, guests and payouts. */}
      <section><h2 className="k-h2 mb-2">What this changes</h2><Effects rows={[["Your page", "Hidden. Nobody can find it or book it."], ["Bookings you have", "They still stand. Guests haven't been told anything yet."], ["Your money", "Payouts wait until this is sorted. Nothing is lost."], ["Your other businesses", "Not affected."]]} /></section>
      <section className="grid gap-4"><h2 className="k-h2">What sorts it out</h2><ul className="j-docs"><DocRow name={PAPERS.registration.name} ask="Your renewed certificate, showing both dates." doc={doc} onDoc={setDoc} /></ul><div className="k-acts"><Btn disabled={!readable(doc)} busy={busy} onClick={() => { setBusy(true); setTimeout(() => move("paused-sent"), 900); }}>{busy ? "Sending" : "Send it to BRDRS"}</Btn><Btn kind="soft" href={CONTACT}>This is a mistake</Btn></div></section>
      {coming.length > 0 && <section><h2 className="k-h2 mb-3">Bookings still to come</h2><div className="j-flat"><Table label="Bookings still to come" rows={coming} keyOf={(r) => r.id} columns={[{ head: "Guest", cell: (r) => <b>{r.guestName}</b> }, { head: "Arrives", cell: (r) => day(r.date) }, { head: "Booking", cell: (r) => r.reference }, { head: "Contact", end: true, cell: (r) => <Btn kind="soft" small onClick={() => open(b.id, `/messages?with=${r.reference}&booking=${r.id}`)}>Message<span className="sr-only"> {r.guestName}</span></Btn> }]} /></div></section>}
    </div>
  );
}
/* TODO(copy): confirm that a pause ends on its own once a document is accepted, and that BRDRS sends expiry reminders. */
const PausedSent = ({ b }: Props) => (
  <div className="grid max-w-3xl gap-9">
    <Title b={b} standing="paused-sent" title="We have your certificate">{b.name} stays paused while we check it. The moment it&apos;s accepted, your page and your payouts switch back on by themselves.</Title>
    <Timeline items={[{ state: "done", title: "Paused", note: "Your registration ran out" }, { state: "done", title: "You sent the new certificate" }, { state: "now", title: "We check it against the registry" }, { title: "You're open again" }]} />
    <div><Btn kind="soft" to="/bookings">See my bookings</Btn></div>
  </div>
);
const Reinstated = ({ b }: Props) => (
  <div className="grid max-w-3xl gap-9">
    <Title b={b} standing="reinstated" title={`${b.name} is open again`}>We&apos;ve accepted your new certificate. Travellers can find and book you, and payouts carry on as before.</Title>
    <Notice tone="good" title="Your registration runs until Thu 30 Sep 2027">We&apos;ll remind you before then, so this doesn&apos;t happen twice.</Notice>
    <div className="k-acts"><Btn to="/bookings/availability">Check my dates</Btn><Btn kind="soft" to="/listing/preview">View my listing</Btn></div>
  </div>
);

/* ---------- Payout details ---------- */
/* TODO(backend): the bank's own reason. */
function PayoutRejected({ b, move }: Props) {
  const c = countryOf(b.country), back = useCameBack(b);
  const [pay, setPay] = useState<PayDraft>({ country: b.country, method: "bank", bank: "", holder: "", last4: "" }), [tried, setTried] = useState(false), [busy, setBusy] = useState(false);
  const bad: Problems = { bank: pay.bank.trim() ? undefined : "Add the name of your bank.", holder: pay.holder.trim() ? undefined : "Add the name on the account.", last4: pay.last4 ? undefined : "Add the full account number." };
  if (c.route === "partner") return <PartnerMore b={b} move={move} email="" />;
  const send = (e: FormEvent) => { e.preventDefault(); setTried(true); if (Object.values(bad).some(Boolean)) return; setBusy(true); setTimeout(() => move("payout-checking"), 900); };
  return (
    <div className="j-split">
      <form className="grid gap-9" onSubmit={send} noValidate>
        <Title b={b} standing="payout-rejected" title="Your bank turned our payment away">You&apos;re still live and guests can still book. We just can&apos;t pay you until these details are right.</Title>
        <Notice tone="bad" title="The name didn't match">The account is in a different name from the one you gave us: &ldquo;{b.name}&rdquo;. Banks send payments back when that happens.</Notice>
        <DirectPayout pay={pay} bad={tried ? bad : {}} onChange={(p) => setPay((v) => ({ ...v, ...p }))} />
        <div><Btn type="submit" busy={busy}>{busy ? "Saving" : "Save new details"}</Btn></div>
      </form>
      <aside className="grid content-start gap-4"><h2 className="k-h2">Waiting for you</h2>{back && <p className="text-5xl font-extrabold tracking-[-.04em] tabular-nums">{formatMoney(back.netAmount, back.currency)}</p>}<p className="k-soft leading-relaxed">What&apos;s waiting goes out with the next payout after we&apos;ve checked the new account.</p><div><Btn kind="soft" small to="/payments/payouts">See my payouts</Btn></div></aside>
    </div>
  );
}
const PayoutChecking = ({ b }: Props) => (
  <div className="grid max-w-3xl gap-9">
    <Title b={b} standing="payout-checking" title="We're checking your new account">Guests can keep booking. Money that&apos;s waiting goes out with the next payout once the account is confirmed.</Title>
    <Timeline items={[{ state: "done", title: "You gave us new details" }, { state: "now", title: "We confirm the name and number" }, { title: "Payouts carry on" }]} />
    <div><Btn kind="soft" to="/payments/payouts">See my payouts</Btn></div>
  </div>
);
function PartnerMore({ b, move }: Props) {
  const [state, setState] = useState<"more" | "done">("more");
  return (
    <div className="grid max-w-3xl gap-9">
      <Title b={b} standing="partner-more" title="Payouts need one more document">Our payment partner has a question for you. Guests can still book; your money waits until it&apos;s answered.</Title>
      <PartnerForm state={state} country={b.country} onState={(s) => { setState(s === "done" ? "done" : "more"); if (s === "done") toast("Sent to our payment partner"); }} />
      {state === "done" && <div><Btn onClick={() => move("live")}><Check aria-hidden />Finish</Btn></div>}
    </div>
  );
}

const VIEWS: Record<View, (p: Props) => ReactNode> = {
  live: InOrder, "under-review": (p) => <Reviewing {...p} />, resent: (p) => <Reviewing {...p} again />, "action-needed": ActionNeeded, approved: Approved, "not-approved": NotApproved,
  appeal: Appeal, "appeal-sent": AppealSent, "appeal-approved": AppealApproved, "appeal-declined": AppealDeclined,
  paused: Paused, "paused-sent": PausedSent, reinstated: Reinstated, "payout-rejected": PayoutRejected, "payout-checking": PayoutChecking, "partner-more": PartnerMore,
};

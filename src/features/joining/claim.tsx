"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Mail, Phone, Search } from "lucide-react";
import { Btn, Confirm, Empty, Outcome, PickOne, TextArea, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { LISTED, search, type Listed } from "./claims";
import { CONTACT, countryOf, typeOf } from "./data";
import { DocRow, readable } from "./documents";
import { EMPTY, setDraft, useDraft, type Doc } from "./draft";
import { JoinTop, Photo, useFreshPage } from "./parts";

/** Claim a page BRDRS already has. TODO(backend): search, proof and the decision (V23) all come from the server. */
export function Claim() {
  const params = useSearchParams(), show = params.get("show"), step = params.get("step");
  const place = LISTED.find((l) => l.id === params.get("id")) ?? (!params.get("id") && (show || step) ? LISTED[0] : undefined);
  useFreshPage(`${place?.id} ${show} ${step}`);
  return (
    <>
      <JoinTop><Btn kind="soft" small to="/join">Back to the start</Btn></JoinTop>
      {!place ? <Find first={params.get("q") ?? ""} />
        : show === "waiting" ? <Waiting l={place} /> : show === "approved" ? <Approved l={place} /> : show === "declined" ? <Declined l={place} />
        : show === "taken-sent" ? <TakenSent l={place} /> : show === "taken" || (place.taken && !step) ? <Taken l={place} />
        : step === "prove" ? <Prove l={place} /> : <Yours l={place} />}
    </>
  );
}

function Find({ first }: { first: string }) {
  const [q, setQ] = useState(first), found = search(q), typed = q.trim().length > 1;
  return (
    <main className="j-wrap grid content-start gap-10 py-10 sm:py-14">
      <header className="grid max-w-4xl gap-6"><h1 className="j-h2 text-[clamp(38px,6vw,80px)]! outline-0" tabIndex={-1}>Find your place on BRDRS</h1>
        <div className="j-bigfind"><Search aria-hidden /><input type="search" aria-label="Business name or area" placeholder="Business name or area" value={q} onChange={(e) => setQ(e.target.value)} /></div></header>
      {typed && !found.length ? <Empty title={`We don't have “${q.trim()}” yet`} actions={<Btn to="/join?show=new">List it from scratch</Btn>}>Try a shorter version of the name, or the area it&apos;s in. If it&apos;s not here, you can add it yourself.</Empty> : (
        <section><h2 className="k-soft mb-3 font-semibold" aria-live="polite">{typed ? `${found.length} ${found.length === 1 ? "place" : "places"} like that` : "A few of the places on our list"}</h2>
          <div className="j-found">{(typed ? found : LISTED).map((l) => <KitLink key={l.id} to={`/join/claim?id=${l.id}`}><span className="pic"><Photo src={l.img} focus={l.focus} sizes="132px" /></span><span className="min-w-0"><b>{l.name}</b><small>{typeOf(l.type).name}, {l.area}</small></span></KitLink>)}</div>
          <p className="k-soft mt-8">Can&apos;t see yours? <KitLink to="/join?show=new" className="k-link">List it from scratch</KitLink></p></section>
      )}
    </main>
  );
}

/** Photo on one side, one question on the other. */
const Split = ({ l, children }: { l: Listed; children: ReactNode }) => (
  <main className="j-wrap grid flex-1 content-start gap-9 pt-4 pb-14 lg:grid-cols-[1fr_1fr] lg:gap-16">
    <div className="j-seg min-h-[clamp(240px,42vh,360px)]! lg:min-h-[min(720px,76vh)]!"><Photo src={l.img} focus={l.focus} sizes="(max-width: 1023px) 100vw, 620px" eager /></div>
    <div className="grid content-center gap-7">{children}</div>
  </main>
);
const Big = ({ children }: { children: ReactNode }) => <h1 className="j-h2 text-[clamp(36px,5vw,68px)]! outline-0" tabIndex={-1}>{children}</h1>;

const Yours = ({ l }: { l: Listed }) => (
  <Split l={l}>
    <Big>Is this yours?</Big>
    <div className="grid gap-1.5"><p className="text-2xl font-bold tracking-tight">{l.name}</p><p className="j-lead">{l.street}<br />{countryOf(l.country).name}</p></div>
    <p className="k-soft max-w-[48ch] leading-relaxed">We put this page together from public information. Once it&apos;s yours, you can change every word and photo on it.</p>
    <div className="k-acts"><Btn to={`/join/claim?id=${l.id}&step=prove`}>Yes, it&apos;s mine</Btn><Btn kind="soft" to="/join/claim">No, keep looking</Btn></div>
  </Split>
);

function Prove({ l }: { l: Listed }) {
  const router = useRouter();
  const [way, setWay] = useState<"phone" | "email" | "paper">("phone"), [sent, setSent] = useState(false), [code, setCode] = useState(""), [wrong, setWrong] = useState(false), [doc, setDoc] = useState<Doc>(), [busy, setBusy] = useState(false);
  const done = () => { setBusy(true); setTimeout(() => router.push(`/join/claim?id=${l.id}&show=waiting`), 900); };
  const check = (e: FormEvent) => { e.preventDefault(); if (code === "000000") { setWrong(true); return; } done(); };
  const where = way === "phone" ? l.phone : `an address at ${l.site}`;
  if (sent) return (
    <Split l={l}>
      <Big>What&apos;s the code?</Big>
      <p className="j-lead">We sent six numbers to {where}. In this practice version nothing is sent, so type any six; 000000 shows what a wrong code looks like.</p>
      <form className="grid gap-5" onSubmit={check}>
        <div className="j-code"><input aria-label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} aria-invalid={wrong || undefined} aria-describedby={wrong ? "code-e" : undefined} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setWrong(false); }} /></div>
        {wrong && <p id="code-e" role="alert" className="font-semibold text-(--bad)">That isn&apos;t the code we sent. Check the newest message and try again.</p>}
        <div className="k-acts"><Btn type="submit" busy={busy} disabled={code.length < 6}>{busy ? "Checking" : "Check the code"}</Btn><Btn kind="soft" onClick={() => { setCode(""); toast("A new code is on its way"); }}>Send a new one</Btn><Btn kind="ghost" onClick={() => { setSent(false); setCode(""); }}>Prove it another way</Btn></div>
      </form>
    </Split>
  );
  return (
    <Split l={l}>
      <Big>Show us it&apos;s yours</Big>
      <p className="j-lead">Pick whichever is quickest. It keeps strangers from taking over {l.name}.</p>
      <PickOne label="How to prove it" value={way} onPick={setWay} items={[
        { id: "phone", icon: <Phone aria-hidden />, title: "Get a code on its phone", note: `The number on the page: ${l.phone}` },
        ...(l.site ? [{ id: "email" as const, icon: <Mail aria-hidden />, title: "Get a code by email", note: `At an address ending in ${l.site}` }] : []),
        { id: "paper", icon: <FileText aria-hidden />, title: "Send a document", note: "A registration, licence or bill with this name and address" },
      ]} />
      {way === "paper" && <ul className="j-docs"><DocRow name="Proof it's yours" ask="A photo or a PDF." doc={doc} onDoc={setDoc} /></ul>}
      <div className="k-acts">{way === "paper" ? <Btn disabled={!readable(doc)} busy={busy} onClick={done}>{busy ? "Sending" : "Send it"}</Btn> : <Btn onClick={() => setSent(true)}>Send me a code</Btn>}<Btn kind="soft" to={`/join/claim?id=${l.id}`}>Back</Btn></div>
    </Split>
  );
}

const Waiting = ({ l }: { l: Listed }) => <main className="j-wrap"><Outcome mood="waiting" title="Thanks. We're checking" actions={<><Btn to="/join">Done for now</Btn><Btn kind="soft" to="/join/claim">Claim another</Btn></>} below={<Timeline items={[{ state: "done", title: "You showed us it's yours" }, { state: "now", title: "Someone at BRDRS checks it", note: "They compare what you sent with what we know about the place." }, { title: `${l.name} is yours`, note: "Then you finish setting it up." }]} />}>We&apos;ll email you when there&apos;s an answer about {l.name}. Until then its page stays as it is.</Outcome></main>;

function Approved({ l }: { l: Listed }) {
  const router = useRouter(), draft = useDraft(), [sure, setSure] = useState(false);
  const other = draft.begun && draft.name.trim() && draft.name !== l.name ? draft.name.trim() : "";
  const finish = () => { setDraft({ ...EMPTY, begun: true, type: l.type, country: l.country, name: l.name, line: typeOf(l.type).line, address: l.street, city: l.area.split(", ").at(-1) ?? "" }); router.push("/join/apply?step=you"); };
  return (
    <Split l={l}>
      <Big>{l.name} is yours</Big>
      <p className="j-lead">Its page, its reviews and its place on the map are in your hands now. We&apos;ve filled in what we already knew, so there&apos;s only you and your payouts left to add.</p>
      <div className="k-acts"><Btn onClick={() => (other ? setSure(true) : finish())}>Finish setting it up</Btn><Btn kind="soft" to="/join/claim">Claim another</Btn></div>
      <Confirm open={sure} onClose={() => setSure(false)} title={`Clear your application for ${other}?`} action="Clear it and carry on" danger onConfirm={() => { setSure(false); finish(); }}>This device keeps one unfinished application at a time. To keep {other}, finish and send that one first.</Confirm>
    </Split>
  );
}
const Declined = ({ l }: { l: Listed }) => (
  <main className="j-wrap"><Outcome mood="oops" title="We couldn't match you to it" actions={<><Btn to={`/join/claim?id=${l.id}&step=prove`}>Try another way</Btn><Btn kind="soft" href={CONTACT}>Talk to someone</Btn></>}>The document you sent shows a different address from the one we have for {l.name}. If it moved, send something with the new address on it. If you meant a different place, <KitLink to="/join/claim" className="k-link">search again</KitLink>.</Outcome></main>
);

function Taken({ l }: { l: Listed }) {
  const router = useRouter(), [why, setWhy] = useState(""), [doc, setDoc] = useState<Doc>(), [tried, setTried] = useState(false), short = why.trim().length < 15;
  const send = (e: FormEvent) => { e.preventDefault(); setTried(true); if (!short) router.push(`/join/claim?id=${l.id}&show=taken-sent`); };
  return (
    <Split l={l}>
      <Big>Someone else has claimed this</Big>
      <p className="j-lead">Another person already looks after {l.name}. If they work with you, ask them to invite you. If you don&apos;t know who it is, tell us and we&apos;ll look into it.</p>
      <form className="k-form" onSubmit={send} noValidate>
        <TextArea label="How are you connected to it?" value={why} onChange={(e) => setWhy(e.target.value)} error={tried && short ? "Tell us a little about your role there." : undefined} />
        <ul className="j-docs"><DocRow name="Proof it's yours" ask="Optional, but it speeds things up." doc={doc} onDoc={setDoc} /></ul>
        <div className="k-acts"><Btn type="submit">Ask BRDRS to look into it</Btn><Btn kind="soft" to="/join/claim">Keep looking</Btn></div>
      </form>
    </Split>
  );
}
const TakenSent = ({ l }: { l: Listed }) => <main className="j-wrap"><Outcome mood="looking" title="We'll look into it" actions={<Btn to="/join/claim">Back to search</Btn>}>We&apos;ll ask the person who claimed {l.name} to show it&apos;s theirs, then email you with what we find. We won&apos;t share your details with them.</Outcome></main>;

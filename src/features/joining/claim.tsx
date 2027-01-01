"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Mail, Phone, Search } from "lucide-react";
import { Btn, Confirm, Empty, Field, FormAlert, Loading, Outcome, PickOne, Select, TextArea, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { ApiError, hasCode } from "@/lib/api/client";
import { useClaim, useClaiming, usePlace, usePlaces, type ClaimView, type Pass } from "@/lib/api/joining";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { uploadPrivateFile } from "@/lib/upload";
import { keepClaim, useClaimPass } from "./application";
import { LISTED, listedFrom, search, useSettled, type Listed } from "./claims";
import { CONTACT, countryOf, typeOf } from "./data";
import { DocRow, readable } from "./documents";
import { EMPTY, setDraft, useDraft, type Doc } from "./draft";
import { JoinTop, Photo, useFreshPage } from "./parts";
import { Said } from "./standing-parts";

/** Claim a page BRDRS already has. */
export const Claim = LIVE ? RealClaim : PracticeClaim;
const Top = () => <JoinTop><Btn kind="soft" small to="/join">Back to the start</Btn></JoinTop>;

function PracticeClaim() {
  const params = useSearchParams(), show = params.get("show"), step = params.get("step");
  const place = LISTED.find((l) => l.id === params.get("id")) ?? (!params.get("id") && (show || step) ? LISTED[0] : undefined);
  useFreshPage(`${place?.id} ${show} ${step}`);
  return (
    <>
      <Top />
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

const Waiting = ({ l }: { l: { name: string } }) => <main className="j-wrap"><Outcome mood="waiting" title="Thanks. We're checking" actions={<><Btn to="/join">Done for now</Btn><Btn kind="soft" to="/join/claim">Claim another</Btn></>} below={<Timeline items={[{ state: "done", title: "You showed us it's yours" }, { state: "now", title: "Someone at BRDRS checks it", note: "They compare what you sent with what we know about the place." }, { title: `${l.name} is yours`, note: "Then you finish setting it up." }]} />}>We&apos;ll email you when there&apos;s an answer about {l.name}. Until then its page stays as it is.</Outcome></main>;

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

/* ---------- On the real backend ---------- */
const canProve = (c: ClaimView) => c.standing === "started" || (c.standing === "waiting" && c.disputed && !c.proved);
function RealClaim() {
  const params = useSearchParams(), router = useRouter(), queries = useQueryClient(), claim = params.get("claim"), key = params.get("key"), id = params.get("id"), step = params.get("step");
  const pass = useClaimPass(), mine = useClaim(pass), place = usePlace(id), l = place.data && listedFrom(place.data);
  // Straight from a private link: keep it, and take it out of the address.
  useEffect(() => {
    if (!claim || !key) return;
    keepClaim({ id: claim, key });
    queries.removeQueries({ queryKey: ["claim", claim] });
    router.replace("/join/claim?show=mine");
  }, [claim, key, queries, router]);
  useFreshPage(`${id} ${step} ${params.get("show")} ${mine.data?.standing}`);
  const here = mine.data?.place?.id === id ? mine.data : undefined, started = here && canProve(here) ? pass : null;
  const asked = id ? place : mine, lost = asked.error instanceof ApiError && [400, 401, 404].includes(asked.error.status);
  const body = !id && !key && params.get("show") !== "mine" ? <RealFind first={params.get("q") ?? ""} mine={mine.data} />
    : asked.isError || (!id && !key && !pass) ? <main className="j-wrap py-10"><Empty mood={lost || !pass ? "looking" : "oops"} title={lost || !pass ? (id ? "We can’t find that place" : "We can’t open that claim") : "We couldn’t load this"} actions={lost || !pass ? <Btn to="/join/claim">Search for your place</Btn> : <Btn onClick={() => void asked.refetch()}>Try again</Btn>}>{lost || !pass ? "The link may be old. Look for your place again." : "Check your connection and try again."}</Empty></main>
    : id ? (!l ? null : step === "prove" && (started || !l.taken) ? <RealProve key={l.id} l={l} started={started} /> : here?.standing === "waiting" ? <MyClaim c={here} /> : l.taken ? <RealTaken l={l} /> : <Yours l={l} />)
    : mine.data ? <MyClaim c={mine.data} /> : null;
  return <><Top />{body ?? <main className="j-wrap"><Loading>One moment…</Loading></main>}</>;
}

function RealFind({ first, mine }: { first: string; mine?: ClaimView }) {
  const [q, setQ] = useState(first), [limit, setLimit] = useState(12), asked = useSettled(q.trim()), found = usePlaces(asked, limit), places = found.data?.places ?? [], total = found.data?.pagination.total ?? 0;
  const ready = asked.length > 1 && found.data && !found.isPlaceholderData;
  return (
    <main className="j-wrap grid content-start gap-10 py-10 sm:py-14">
      <header className="grid max-w-4xl gap-6"><h1 className="j-h2 text-[clamp(38px,6vw,80px)]! outline-0" tabIndex={-1}>Find your place on BRDRS</h1>
        <div className="j-bigfind"><Search aria-hidden /><input type="search" aria-label="Business name or area" placeholder="Business name or area" value={q} onChange={(e) => { setQ(e.target.value); setLimit(12); }} /></div>
        {mine?.place && mine.standing !== "started" && <p className="k-soft">You&apos;ve already claimed {mine.place.name}. <KitLink to="/join/claim?show=mine" className="k-link">See where it is</KitLink></p>}</header>
      {found.isError ? <Empty mood="oops" title="We couldn’t search just now" actions={<Btn onClick={() => void found.refetch()}>Try again</Btn>}>Check your connection and try again.</Empty>
        : asked.length < 2 ? <p className="j-lead">Type its name, or the town or street it&apos;s on. We list some places before their owners join.</p>
        : ready && !places.length ? <Empty title={`We don't have “${asked}” yet`} actions={<Btn to="/join?show=new">List it from scratch</Btn>}>Try a shorter version of the name, or the area it&apos;s in. If it&apos;s not here, you can add it yourself.</Empty> : (
        <section><h2 className="k-soft mb-3 font-semibold" aria-live="polite">{ready ? `${total} ${total === 1 ? "place" : "places"} like that` : "Looking…"}</h2>
          <div className="j-found">{places.map(listedFrom).map((l) => <KitLink key={l.id} to={`/join/claim?id=${l.id}`}><span className="pic"><Photo src={l.img} sizes="132px" /></span><span className="min-w-0"><b>{l.name}</b><small>{[typeOf(l.type).name, l.area].filter(Boolean).join(", ")}{l.taken && <><br />Somebody looks after it already</>}</small></span></KitLink>)}</div>
          {total > places.length && <div className="mt-6"><Btn kind="soft" busy={found.isFetching} onClick={() => setLimit((n) => Math.min(n + 24, 100))}>Show more</Btn></div>}
          <p className="k-soft mt-8">Can&apos;t see yours? <KitLink to="/join?show=new" className="k-link">List it from scratch</KitLink></p></section>
      )}
    </main>
  );
}

const ROLES = ["I own it", "I’m a co-owner or director", "I manage it for the owner"], NOBODY = { name: "", email: "", role: "", said: "" };
const missingFrom = (who: typeof NOBODY, taken?: boolean) => ({ name: who.name.trim().length > 1 ? undefined : "Add your name.", email: /^\S+@\S+\.\S+$/.test(who.email.trim()) ? undefined : "Add an email address we can write to.", role: who.role ? undefined : "Choose your role.", said: !taken || who.said.trim().length > 14 ? undefined : "Tell us a little about how it's yours." });
const claimFor = (l: Listed, who: typeof NOBODY) => ({ placeId: l.id, name: who.name.trim(), email: who.email.trim(), role: who.role, said: who.said.trim() || undefined });
function Who({ who, onWho, bad, taken }: { who: typeof NOBODY; onWho: (who: typeof NOBODY) => void; bad: Partial<ReturnType<typeof missingFrom>>; taken?: boolean }) {
  const of = (k: keyof typeof NOBODY) => ({ value: who[k], error: bad[k], onChange: (e: { target: { value: string } }) => onWho({ ...who, [k]: e.target.value }) });
  return (
    <>
      <div className="k-two"><Field label="Your name" autoComplete="name" {...of("name")} /><Field label="Your email" type="email" autoComplete="email" hint="Our answer goes here." {...of("email")} /></div>
      <Select label="Your role" {...of("role")}><option value="" disabled>Choose one</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</Select>
      {taken && <TextArea label="How is it yours?" maxLength={2000} {...of("said")} />}
    </>
  );
}

/** Goes to BRDRS with only the reason why. They can add proof afterwards. */
function RealTaken({ l }: { l: Listed }) {
  const router = useRouter(), act = useClaiming(), { busy, error, run } = useSaving(), [who, setWho] = useState(NOBODY), [tried, setTried] = useState(false), bad = missingFrom(who, true);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!Object.values(bad).some(Boolean) && (await run(async () => keepClaim(await act.start(claimFor(l, who)))))) router.replace("/join/claim?show=mine");
  };
  return (
    <Split l={l}>
      <Big>Someone else looks after this</Big>
      <p className="j-lead">If the person who runs {l.name} on BRDRS works with you, ask them to invite you. If it&apos;s really yours, tell us and we&apos;ll look into it.</p>
      <form className="k-form" onSubmit={send} noValidate>
        <Who who={who} onWho={setWho} bad={tried ? bad : {}} taken />
        <FormAlert message={error} />
        <div className="k-acts"><Btn type="submit" busy={busy}>Ask BRDRS to look into it</Btn><Btn kind="soft" to="/join/claim">Keep looking</Btn></div>
      </form>
    </Split>
  );
}

/** Codes only go to details BRDRS already has, or to an address at the place's own website. */
function RealProve({ l, started }: { l: Listed; started: Pass | null }) {
  const router = useRouter(), act = useClaiming(), { busy, error, run, clear } = useSaving(), ways = l.ways ?? ["paper"];
  const [way, setWay] = useState(ways[0]), [who, setWho] = useState(NOBODY), [at, setAt] = useState(""), [doc, setDoc] = useState<Doc>(), [tried, setTried] = useState(false);
  const [sent, setSent] = useState<{ sentTo: string; minutes: number; codesLeft: number } | null>(null), [code, setCode] = useState(""), [wrong, setWrong] = useState(false);
  const bad = started ? {} : missingFrom(who), asks = way === "email" ? l.emailAsks : undefined, badAt = asks && !at.trim().toLowerCase().endsWith(`@${asks}`) ? `Use an address that ends in @${asks}.` : undefined;
  // Made once: sending another code, or a document instead, carries on with the same claim.
  const open = async () => {
    if (started) return started;
    const pass = await act.start(claimFor(l, who));
    keepClaim(pass);
    return pass;
  };
  const sendCode = async () => { setSent(await act.sendCode(await open(), way as "phone" | "email", asks && at.trim())); setCode(""); setWrong(false); };
  const done = () => router.replace("/join/claim?show=mine");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (badAt || Object.values(bad).some(Boolean)) return;
    if (way !== "paper") return void run(sendCode);
    if (doc?.key && (await run(async () => act.sendPaper(await open(), { name: doc.name, objectKey: doc.key! })))) done();
  };
  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(async () => { try { await act.checkCode(started!, code); } catch (e) { setWrong(hasCode(e, "WRONG_CODE", "CODE_EXPIRED")); throw e; } })) done();
  };
  if (sent && started) return (
    <Split l={l}>
      <Big>What&apos;s the code?</Big>
      <p className="j-lead">We sent six numbers to {sent.sentTo}. They work for {sent.minutes} minutes.</p>
      <form className="grid gap-5" onSubmit={check}>
        <div className="j-code"><input aria-label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} aria-invalid={wrong || undefined} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setWrong(false); clear(); }} /></div>
        <FormAlert message={error} />
        <div className="k-acts"><Btn type="submit" busy={busy} disabled={code.length < 6}>Check the code</Btn>{sent.codesLeft > 0 && <Btn kind="soft" disabled={busy} onClick={() => void run(sendCode, "A new code is on its way")}>Send a new one</Btn>}<Btn kind="ghost" onClick={() => { clear(); setSent(null); }}>Prove it another way</Btn></div>
      </form>
    </Split>
  );
  return (
    <Split l={l}>
      <Big>Show us it&apos;s yours</Big>
      <p className="j-lead">Pick whichever is quickest. It keeps strangers from taking over {l.name}.</p>
      <form className="k-form" onSubmit={send} noValidate>
        {!started && <Who who={who} onWho={setWho} bad={tried ? bad : {}} />}
        <PickOne label="How to prove it" value={way} onPick={(w) => { clear(); setWay(w); }} items={[
          ...(ways.includes("phone") ? [{ id: "phone" as const, icon: <Phone aria-hidden />, title: "Get a code on its phone", note: `The number we have: ${l.phone}` }] : []),
          ...(ways.includes("email") ? [{ id: "email" as const, icon: <Mail aria-hidden />, title: "Get a code by email", note: `At an address ending in ${l.site}` }] : []),
          { id: "paper", icon: <FileText aria-hidden />, title: "Send a document", note: "A registration, licence or bill with this name and address" },
        ]} />
        {asks && <Field label={`Your address there, ending in @${asks}`} type="email" autoComplete="off" value={at} error={tried ? badAt : undefined} onChange={(e) => setAt(e.target.value)} />}
        {way === "paper" && <ul className="j-docs"><DocRow name="Proof it's yours" ask="A photo or a PDF." doc={doc} onDoc={setDoc} send={(file, onProgress) => uploadPrivateFile(file, { folder: "vendorClaims", onProgress })} /></ul>}
        <FormAlert message={error} />
        <div className="k-acts"><Btn type="submit" busy={busy} disabled={way === "paper" && !doc?.key}>{way === "paper" ? "Send it" : "Send me a code"}</Btn><Btn kind="soft" to={`/join/claim?id=${l.id}`}>Back</Btn></div>
      </form>
    </Split>
  );
}

function MyClaim({ c }: { c: ClaimView }) {
  const name = c.place?.name ?? "that place", again = `/join/claim?id=${c.place?.id}&step=prove`;
  if (c.standing === "waiting" && c.disputed) return (
    <main className="j-wrap"><Outcome mood="looking" title="We'll look into it" actions={<>{!c.proved && <Btn to={again}>Show us it&apos;s yours</Btn>}<Btn kind="soft" to="/join/claim">Back to search</Btn></>}>
      We&apos;ll email you with what we find about {name}. We won&apos;t share your details with whoever has it now.{!c.proved && " A code or a document helps us answer sooner."}
    </Outcome></main>
  );
  if (c.standing === "waiting") return <Waiting l={{ name }} />;
  if (c.standing === "approved") return <main className="j-wrap"><Outcome mood="happy" title={`${name} is yours`} actions={<><Btn to="/join?show=link">Send me the link again</Btn><Btn kind="soft" to="/join/claim">Claim another</Btn></>}>We&apos;ve emailed you a private link to finish setting it up. What we already knew is filled in.</Outcome></main>;
  if (c.standing === "declined") return (
    <main className="j-wrap grid max-w-4xl content-start gap-9 py-10">
      <Big>We couldn&apos;t match you to {name}</Big>
      {c.answer && <Said>{c.answer}</Said>}
      <div className="k-acts">{c.place && <Btn to={again}>Try another way</Btn>}<Btn kind="soft" href={CONTACT}>Talk to someone</Btn></div>
      <p className="k-soft">Meant a different place? <KitLink to="/join/claim" className="k-link">Search again</KitLink></p>
    </main>
  );
  return <main className="j-wrap"><Outcome mood="looking" title={`Show us ${name} is yours`} actions={<>{c.place && <Btn to={again}>Carry on</Btn>}<Btn kind="soft" to="/join/claim">Claim another</Btn></>}>You&apos;ve told us who you are. We still need a code or a document.</Outcome></main>;
}

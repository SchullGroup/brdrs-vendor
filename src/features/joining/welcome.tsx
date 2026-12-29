"use client";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, FileText, IdCard, Landmark, Search, Wallet } from "lucide-react";
import { Btn, Confirm, Field, Outcome } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { CONTACT, countryOf, moneyName, PAPERS, photoOf, said, typeOf, type TypeId } from "./data";
import { clearDraft, finished, nextStep, papersFor, SAMPLE, setDraft, STEP_NAME, stepsFor, useDraft, type Draft } from "./draft";
import { JoinTop, Photo, Sentence } from "./parts";

/** A first guess at the country, from the clock. It stays on the device and is one tap to change. */
const ZONES: Record<string, string> = { "Africa/Lagos": "NG", "Africa/Accra": "GH", "Africa/Nairobi": "KE", "Africa/Kigali": "RW", "Africa/Johannesburg": "ZA", "America/Port_of_Spain": "TT", "America/Jamaica": "JM", "America/Barbados": "BB", "America/St_Lucia": "LC", "America/Anguilla": "AI", "Europe/London": "GB", "America/New_York": "US", "America/Toronto": "CA" };
const still = () => () => {};
const useGuess = () => useSyncExternalStore(still, () => ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? "NG", () => "NG");

export function Welcome() {
  const show = useSearchParams().get("show"), saved = useDraft();
  if (show === "elsewhere") return <Elsewhere />;
  if (show === "resume") return <Resume draft={SAMPLE} />;
  if (saved.begun && show !== "new") return <Resume draft={saved} />;
  return <FirstVisit />;
}

function FirstVisit() {
  const router = useRouter(), draft = useDraft(), guess = useGuess();
  const type = (draft.type || "restaurant") as TypeId, country = draft.country || guess, t = typeOf(type), img = photoOf(type, country);
  const [before, setBefore] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const parts = stepsFor(country).length;
  const start = () => { setDraft({ type, country, begun: true }); router.push("/join/apply"); };
  const find = (e: FormEvent) => { e.preventDefault(); router.push(`/join/claim?q=${encodeURIComponent(q.trim())}`); };
  return (
    <>
      <JoinTop over><Btn kind="soft" small to="/login">Sign in</Btn></JoinTop>
      <main>
        <section className="j-hero">
          <div className="j-pics" aria-hidden>{[before, img].filter((s, i, all): s is string => Boolean(s) && all.indexOf(s) === i).map((src) => <span key={src}><Photo src={src} focus={src === img ? t.focus : undefined} eager /></span>)}</div>
          <Sentence type={type} country={country} onType={(id) => { setBefore(img); setDraft({ type: id }); }} onCountry={(code) => { setBefore(img); setDraft({ country: code }); }}
            elsewhere={<p className="k-soft mt-5 leading-relaxed">Not on the list? <KitLink to="/join?show=elsewhere" className="k-link">Tell us where you are</KitLink></p>} />
          <div className="j-go"><Btn onClick={start}>List my business</Btn><p>{parts} short parts after this. Stop whenever you like and we&apos;ll keep your place.</p></div>
        </section>

        <div className="j-wrap">
          <section className="j-band two">
            <h2 className="j-h2">For {t.say} in {said(country)}, keep these nearby</h2>
            <Nearby type={type} country={country} />
          </section>
          <section className="j-band two even pt-0!">
            <div className="j-scene">
              <Photo src="/media/block-party.jpg" focus="50% 30%" sizes="(max-width: 900px) 100vw, 580px" eager />
              <div className="j-note"><small>What a booking looks like</small><b>Ada wants to come</b><p>2 guests from London, next Friday</p></div>
            </div>
            <div className="grid content-center gap-5">
              <h2 className="j-h2">When someone wants to come, you&apos;ll know</h2>
              <p className="j-lead">People planning trips home, and trips to places they&apos;ve never been, book through BRDRS. You see who&apos;s coming, say yes, answer their questions, and check when each payment is due.</p>
              <p className="j-lead">You&apos;ll read the fee and the full agreement before you sign anything.</p>
            </div>
          </section>
          <section className="j-band pt-0!">
            <div className="grid gap-5"><h2 className="j-h2">You might be on BRDRS already</h2><p className="j-lead">We list some places before their owners join. If one is yours, claim it and skip most of the typing.</p></div>
            <form onSubmit={find} className="flex max-w-3xl flex-wrap gap-3"><div className="j-bigfind min-w-0 flex-[1_1_320px]"><Search aria-hidden /><input type="search" aria-label="Your business name" placeholder="Your business name" value={q} onChange={(e) => setQ(e.target.value)} /></div><Btn kind="white" type="submit" className="sm:min-h-19! sm:px-8!">Look for it</Btn></form>
          </section>
          <footer className="j-foot"><span>Been invited to bring a lot of listings? <KitLink to="/join/import" className="k-link">Import them from a spreadsheet</KitLink></span><a href={CONTACT} className="k-link -my-3 py-3">Ask us something first</a></footer>
        </div>
      </main>
    </>
  );
}

function Nearby({ type, country }: { type: TypeId; country: string }) {
  const c = countryOf(country);
  const items = c.route === "partner"
    ? [{ icon: IdCard, name: "Your ID", ask: "Our payment partner asks to see it." }, { icon: Landmark, name: "Your bank details", ask: `An account that takes ${moneyName(c.money)}. They go to the payment partner too.` }, { icon: FileText, name: "Your business address", ask: "The one guests will come to, or the one it's registered at." }]
    : [...papersFor({ type, role: "" }).map((id) => ({ icon: id === "id" ? IdCard : id === "registration" ? BadgeCheck : FileText, ...PAPERS[id] })), { icon: FileText, name: "Insurance, if you have it", ask: "You don't need it to join. Businesses that have it get priority." }, { icon: Wallet, name: c.mobile ? "Your bank or mobile money details" : "Your bank details", ask: "So we know where to send your money." }];
  return <ul className="j-need">{items.map(({ icon: Glyph, name, ask }) => <li key={name}><Glyph aria-hidden /><b>{name}</b><p>{ask}</p></li>)}</ul>;
}

function Resume({ draft }: { draft: Draft }) {
  const router = useRouter(), [sure, setSure] = useState(false);
  const steps = stepsFor(draft.country), next = nextStep(draft), t = typeOf(draft.type), done = steps.filter((s) => s !== "review" && finished(s, draft)).length;
  const first = draft.person.trim().split(" ")[0], left = steps.length - done;
  const carryOn = () => { setDraft(draft); router.push(`/join/apply?step=${next}`); };
  return (
    <>
      <JoinTop over><Btn kind="soft" small to="/login">Sign in</Btn></JoinTop>
      <main className="flex flex-1 flex-col">
        <section className="j-hero flex-1">
          <div className="j-pics" aria-hidden><span><Photo src={photoOf(draft.type, draft.country)} focus={t.focus} eager /></span></div>
          <div className="grid max-w-4xl gap-6">
            <h1 className="j-h2 text-[clamp(40px,7vw,88px)]!" tabIndex={-1}>{first ? `Welcome back, ${first}` : "Welcome back"}</h1>
            <p className="max-w-[44ch] text-lg leading-relaxed text-white/90">{draft.name || "Your application"} is saved on this device, just as you left it. {left === 1 ? "There's only the last look to go." : `${left} of ${steps.length} parts to go, starting with ${STEP_NAME[next].toLowerCase()}.`}</p>
            <div className="j-go mt-0!"><Btn onClick={carryOn}>Pick up where I left off</Btn><Btn kind="soft" onClick={() => setSure(true)} className="bg-white/20! text-white! backdrop-blur-xl">Start again</Btn></div>
          </div>
        </section>
      </main>
      <Confirm open={sure} onClose={() => setSure(false)} title="Start again?" action="Clear it and start again" danger onConfirm={() => { clearDraft(); setSure(false); router.push("/join?show=new"); }}>Everything you&apos;ve filled in for {draft.name || "this application"} will be cleared from this device. This can&apos;t be undone.</Confirm>
    </>
  );
}

/** TODO(backend): save the country and email so BRDRS can write when it opens there. */
function Elsewhere() {
  const [country, setCountry] = useState(""), [email, setEmail] = useState(""), [tried, setTried] = useState(false), [sent, setSent] = useState(false);
  const bad = { country: country.trim() ? undefined : "Add your country.", email: /^\S+@\S+\.\S+$/.test(email) ? undefined : "Add an email address we can write to." };
  const send = (e: FormEvent) => { e.preventDefault(); setTried(true); if (!bad.country && !bad.email) setSent(true); };
  return (
    <>
      <JoinTop><Btn kind="soft" small to="/join">Back</Btn></JoinTop>
      <main className="j-wrap grid flex-1 content-center py-10">
        {sent ? <Outcome mood="travel" title={`We'll write when we reach ${country.trim()}`} actions={<Btn kind="soft" to="/join">Back to the start</Btn>}>We&apos;ll use {email} for that and nothing else.</Outcome> : (
          <div className="mx-auto grid w-full max-w-xl gap-7">
            <header className="j-title"><h1 tabIndex={-1}>We can&apos;t list there yet</h1><p>BRDRS works with businesses in Africa, the Caribbean, Europe, the UK and North America for now. Tell us where you are and we&apos;ll write when that changes.</p></header>
            <form className="k-form" onSubmit={send} noValidate><Field label="Country" autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} error={tried ? bad.country : undefined} /><Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={tried ? bad.email : undefined} /><Btn type="submit">Tell me when you open here</Btn></form>
          </div>
        )}
      </main>
    </>
  );
}

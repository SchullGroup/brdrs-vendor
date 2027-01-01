"use client";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Btn, Field, FormAlert, Loading, Notice, Select, Sheet, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { hasLink, usePass, useWorking } from "./application";
import { addBusiness } from "./businesses";
import { useListed } from "./claims";
import { COUNTRIES, EXTRAS, CONTACT, countryOf, moneyName, PAPERS, photoOf, said, typeOf, type DocId } from "./data";
import { DocList, PhotoTip, IfYouHaveIt } from "./documents";
import { clearDraft, finished, fullPhone, papersFor, problems, readDraft, SAMPLE, setDraft, stepsFor, useDraft, type Doc, type Draft, type PartnerState, type Problems, type StepId } from "./draft";
import { JoinTop, ListingPreview, Photo, Progress, Tick, useFreshPage } from "./parts";
import { DirectPayout, PartnerForm } from "./payouts";

/** Preview addresses such as /join/apply?step=documents&show=problems start from a filled-in example. */
const PREVIEWS: Record<string, Partial<Draft>> = {
  sample: {},
  ready: { docs: Object.fromEntries(["id", "registration", "food"].map((id) => [id, { state: "ok", name: `${id}.jpg` }])) },
  complete: { signed: "Tomi Bello", agreed: true, docs: Object.fromEntries(["id", "registration", "food"].map((id) => [id, { state: "ok", name: `${id}.jpg` }])) },
  problems: { docs: { id: { state: "blurry", name: "IMG_2041.jpg" }, registration: { state: "wrong", name: "electricity-bill.pdf" }, food: { state: "ok", name: "food-permit.pdf" } } },
  uploading: { docs: { id: { state: "ok", name: "passport.jpg" }, registration: { state: "uploading", name: "certificate.pdf" } } },
  type: { docs: { id: { state: "ok", name: "passport.jpg" }, registration: { state: "type", name: "certificate.docx" }, food: { state: "big", name: "permit-scan.pdf" } } },
  partner: { country: "GB", city: "London", name: "Marbella Rooms", type: "short-let", line: "A quiet flat five minutes from the station" },
  "partner-more": { country: "GB", city: "London", name: "Marbella Rooms", type: "short-let", line: "A quiet flat five minutes from the station", partner: "more" },
  "partner-done": { country: "GB", city: "London", name: "Marbella Rooms", type: "short-let", line: "A quiet flat five minutes from the station", partner: "done" },
  mobile: { country: "GH", city: "Accra", method: "mobile", last4: "", bank: "", holder: "" },
};

export const Apply = LIVE ? RealApply : PracticeApply;

function PracticeApply() {
  const router = useRouter(), params = useSearchParams(), saved = useDraft();
  const show = params.get("show"), preview = show && PREVIEWS[show] ? { ...SAMPLE, ...PREVIEWS[show] } : null;
  const [trial, setTrial] = useState<Partial<Draft>>({});
  const draft: Draft = preview ? { ...preview, ...trial } : { ...saved, type: saved.type || "restaurant", country: saved.country || "NG" };
  const change = (c: Partial<Draft>) => (preview ? setTrial((t) => ({ ...t, ...c })) : setDraft({ ...c, begun: true, type: draft.type, country: draft.country }));
  const steps = stepsFor(draft.country), asked = params.get("step") as StepId | null, step = asked && steps.includes(asked) ? asked : steps[0];

  const [tried, setTried] = useState<StepId | null>(null), [busy, setBusy] = useState(false), sent = useRef(false);
  // Next hides a page you leave instead of discarding it, so tidy up on the way out or the next application starts "Sending".
  useEffect(() => () => {
    setBusy(false);
    setTried(null);
    if (sent.current) clearDraft();
    sent.current = false;
  }, []);

  const at = steps.indexOf(step), tail = show ? `&show=${show}` : "";
  const goTo = (s: StepId) => router.push(`/join/apply?step=${s}${tail}`);
  const next = () => {
    if (step === "review") return send();
    if (!finished(step, draft)) return setTried(step);
    goTo(steps[at + 1]);
  };
  const send = () => {
    setBusy(true);
    setTimeout(() => {
      const id = addBusiness({ name: draft.name.trim(), type: typeOf(draft.type).id, country: draft.country, city: draft.city.trim(), paid: countryOf(draft.country).route === "partner" ? "Payment partner" : `${draft.bank}, ending ${draft.last4}` });
      sent.current = !preview;
      router.push(`/join/sent?business=${id}`);
    }, 1200);
  };
  return <Screen step={step} steps={steps} draft={draft} bad={tried === step ? problems(step, draft) : {}} busy={busy} change={change} goTo={goTo} onNext={next}
    missing={steps.filter((s) => s !== "review" && !finished(s, draft))} onBack={() => (at ? goTo(steps[at - 1]) : router.push(preview ? "/join" : "/join?show=new"))} close={<Btn kind="soft" small to="/join" className="max-[380px]:px-3!">Save and close</Btn>}
    // A document finishes checking after a moment, so read the draft as it is by then.
    onDoc={(id, doc) => change({ docs: { ...(preview ? draft : readDraft()).docs, [id]: doc } })} />;
}

/** Every answer is saved to BRDRS as they go, so the link in their email picks up from here on any device. */
function RealApply() {
  const router = useRouter(), params = useSearchParams(), pass = usePass(), { app, query, draft, change, save, pay, dropPay, setDoc, upload, submit, payTouched } = useWorking(pass), { busy, error, run, clear } = useSaving();
  const steps = stepsFor(draft.country), asked = params.get("step") as StepId | null, step = asked && steps.includes(asked) ? asked : steps[0], at = steps.indexOf(step);
  const [tried, setTried] = useState<StepId | null>(null), number = useRef(""), sent = useRef(false);
  useEffect(() => () => { setTried(null); clear(); dropPay(); number.current = ""; sent.current = false; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- on the way out only
  const open = app && ["draft", "action-needed"].includes(app.standing), lost = query.error instanceof ApiError && [401, 404].includes(query.error.status), gone = !pass || lost || (query.isError && !app) || (app && !open);
  useEffect(() => { if (gone && (pass || !hasLink()) && !sent.current) router.replace("/join"); }, [gone, pass, router]);
  if (!app) return <><JoinTop /><main className="j-wrap"><Loading>Opening your application…</Loading></main></>;

  const bad = tried === step || params.get("fix") ? problems(step, draft) : {}, leave = (to: string) => { clear(); router.push(to); };
  const goTo = (s: StepId, fix = false) => leave(`/join/apply?step=${s}${fix ? "&fix=1" : ""}`);
  const saveAll = async () => { if (payTouched && finished("payouts", draft)) { await pay({ number: number.current }); number.current = ""; } await save(); };
  const next = async () => {
    if (step === "review") {
      sent.current = true;
      if (await run(submit)) return router.push("/join/sent");
      sent.current = false;
      void query.refetch(); // It says which parts aren't finished.
      return;
    }
    if (!finished(step, draft)) return setTried(step);
    if (await run(saveAll)) goTo(steps[at + 1]);
    else void query.refetch(); // Sent or withdrawn from somewhere else: that takes them to where it is now.
  };
  // Leaving halfway still keeps what's there, whether or not it's finished.
  const keep = async (to: string) => { if (await run(saveAll)) leave(to); else void query.refetch(); };
  return <Screen step={step} steps={steps} draft={draft} bad={bad} busy={busy} error={error} change={change} goTo={(s) => goTo(s, true)} onNext={() => void next()} onBlur={() => void save(false).catch(() => {})} again={app.standing === "action-needed"}
    missing={steps.filter((s) => app.problems.some((p) => p.step === s))} onBack={() => { if (at) return void keep(`/join/apply?step=${steps[at - 1]}`); setDraft({ type: typeOf(draft.type).id, country: draft.country }); void keep("/join?show=new"); }} close={<Btn kind="soft" small disabled={busy} onClick={() => void keep("/join")} className="max-[380px]:px-3!">Save and close</Btn>}
    onDoc={setDoc} upload={upload} onNumber={(digits) => { number.current = digits; }} askCountry={!app.answers.country} />;
}

interface Shown {
  step: StepId; steps: StepId[]; draft: Draft; bad: Problems; /** The parts that aren't finished. */ missing: StepId[]; busy: boolean; error?: string; close: ReactNode;
  change: (c: Partial<Draft>) => void; goTo: (s: StepId) => void; onNext: () => void; onBack: () => void; onBlur?: () => void; /** It was sent before, and BRDRS asked for something. */ again?: boolean;
  onDoc: (id: DocId, doc: Doc) => void; upload?: ComponentProps<typeof DocList>["upload"]; onNumber?: (digits: string) => void; askCountry?: boolean;
}
function Screen(props: Shown) {
  const { step, steps, draft, busy, error, again } = props, missing = step === "review" ? props.missing : [], form = useRef<HTMLFormElement>(null);
  useFreshPage(step);
  const side = step === "business" || step === "you" || step === "payouts" || step === "documents";
  const next = (e: FormEvent) => { e.preventDefault(); if (busy) return; props.onNext(); requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); };
  return (
    <>
      <JoinTop>{props.close}</JoinTop>
      <main className={`j-apply ${side ? "side" : ""}`}>
        <form ref={form} id="join" className="j-form" onSubmit={next} onBlur={props.onBlur} noValidate>
          <Progress at={step} steps={steps} />
          <Part key={step} {...props} missing={missing} />
          <FormAlert message={error ?? ""} />
        </form>
        {side && <aside className={step === "business" || step === "documents" ? "" : "max-[979px]:hidden"}>{
          step === "documents" ? <PhotoTip /> : step === "payouts" ? <MoneyPath draft={draft} />
            : <><ListingPreview draft={draft} eager /><p className="j-cap">How travellers will see it. The photo is a stand-in until you add your own.</p></>}</aside>}
        <div className="j-bar">
          <Btn kind="soft" onClick={props.onBack} disabled={busy}>Back</Btn>
          <Btn type="submit" form="join" busy={busy} disabled={missing.length > 0}>{step === "review" ? (busy ? "Sending" : again ? "Send it again" : "Send my application") : "Continue"}</Btn>
        </div>
      </main>
    </>
  );
}

const Head = ({ title, children }: { title: string; children?: ReactNode }) => <header><h1 tabIndex={-1}>{title}</h1>{children && <p className="j-lead">{children}</p>}</header>;

function Part({ step, draft, bad, change, missing, goTo, onDoc, upload, onNumber, askCountry }: Shown) {
  const match = useListed(step === "business" ? draft.name : "");
  const t = typeOf(draft.type), c = countryOf(draft.country);
  const text = (k: "name" | "line" | "address" | "city" | "also" | "link" | "person" | "phone" | "email" | "signed") => ({ value: draft[k], error: bad[k], onChange: (e: { target: { value: string } }) => change({ [k]: e.target.value }) });

  if (step === "business") return (
      <>
        <Head title="What do people call it?">The basics for your page. You can change all of it later.</Head>
        <div className="k-form">
          {askCountry && <Select label="Country it’s in" value={draft.country} onChange={(e) => change({ country: e.target.value })}><option value="" disabled>Choose one</option>{COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</Select>}
          <Field label="Business name" autoComplete="organization" {...text("name")} />
          {match && <Notice title={`Is this ${match.name} in ${match.area}?`} actions={<Btn kind="soft" small to={`/join/claim?id=${match.id}`}>Yes, claim it</Btn>}>It&apos;s already on BRDRS. Claim it and you can skip most of this.</Notice>}
          <Field label="What you do, in one line" placeholder={t.line} maxLength={90} {...text("line")} hint={draft.line.length > 60 ? `${90 - draft.line.length} characters left` : undefined} />
          <div className="k-two"><Field label="Street and area" autoComplete="street-address" {...text("address")} /><Field label="Town or city" autoComplete="address-level2" placeholder={c.city} {...text("city")} /></div>
          <Field label="Anywhere else you work, if you do" placeholder="Abuja, Accra" hint="Other towns or cities, with a comma between them. Add each address once you’re approved." maxLength={200} {...text("also")} />
          <Field label="Website or social page, if you have one" type="url" inputMode="url" autoComplete="url" {...text("link")} />
        </div>
      </>
    );
  if (step === "you") return (
    <>
      <Head title="And who are you?">So we know who we&apos;re talking to. None of this goes on your page.</Head>
      <div className="k-form">
        <Field label="First and last name" hint="As they appear on your ID" autoComplete="name" {...text("person")} />
        <Select label="Your role" value={draft.role} error={bad.role} onChange={(e) => change({ role: e.target.value as Draft["role"] })} hint={draft.role === "manager" && c.route === "direct" ? "We'll ask for a short letter from the owner." : undefined}><option value="" disabled>Choose one</option><option value="owner">I own it</option><option value="director">I&apos;m a co-owner or director</option><option value="manager">I manage it for the owner</option></Select>
        <Field label={`Mobile number (${c.dial})`} type="tel" autoComplete="tel-national" {...text("phone")} />
        <Field label="Email" type="email" autoComplete="email" hint={LIVE ? "We’ll send you a private link, so you can carry on from any device. Decisions go here too." : "Decisions and booking news go here."} {...text("email")} />
      </div>
    </>
  );
  if (step === "payouts") return c.route === "partner" ? (
    <>
      <Head title="How you get paid">In {said(c.code)}, our payment partner checks who you are and sends your money. You do it here, without leaving this page.</Head>
      <PartnerForm state={draft.partner} country={draft.country} onState={(partner: PartnerState) => change({ partner })} />
      {bad.partner && <Notice tone="bad" title={bad.partner} alert />}
    </>
  ) : (
    <>
      <Head title="Where should your money go?">We pay you in {moneyName(c.money)}, straight to {c.mobile ? "your bank or mobile money" : "your bank"}.</Head>
      <DirectPayout pay={draft} bad={bad} onChange={change} onNumber={onNumber} />
    </>
  );
  if (step === "documents") return (
    <>
      <Head title="Show us it's you">Photos from your phone are fine. Something at the office? Save and close, then finish it tomorrow.</Head>
      {bad.docs && <Notice tone="bad" title={bad.docs} alert>Add what&apos;s missing, or save and come back when you have it.</Notice>}
      <DocList ids={papersFor(draft)} docs={draft.docs} onDoc={onDoc} upload={upload} />
      <IfYouHaveIt docs={draft.docs} onDoc={onDoc} upload={upload} />
    </>
  );
  if (step === "agreement") return <Agreement draft={draft} bad={bad} change={change} />;
  return <Review draft={draft} missing={missing} goTo={goTo} />;
}

const MoneyPath = ({ draft }: { draft: Draft }) => (
  <div className="rounded-(--r-lg) bg-(--surface) p-7">
    <h2 className="k-h2 mb-6">What happens to a payment</h2>
    {/* TODO(copy): say when money is released once BRDRS confirms payout timing. */}
    <Timeline items={[{ title: "A guest books and pays", note: "BRDRS takes the payment, so you never chase one." }, { title: "They come", note: `To ${draft.name || "your place"}.` }, { state: "now", title: "You're paid", note: "Every booking shows its own payout date in your portal." }]} />
  </div>
);

/** TODO(copy): the real vendor agreement, its version and the service fee. This is a plain-words sample. */
function Agreement({ draft, bad, change }: { draft: Draft; bad: Problems; change: (c: Partial<Draft>) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Head title="What we're agreeing to">The short version. The full agreement is the one that counts, so read that too.</Head>
      <div className="j-deal">
        <section><h2>You</h2><ul><li>Keep your prices, photos and open dates true.</li><li>Honour the bookings you accept.</li><li>Tell guests and BRDRS quickly if something goes wrong.</li><li>Keep your licences up to date, and your insurance if you have it.</li></ul></section>
        <section><h2>BRDRS</h2><ul><li>Puts your business in front of travellers.</li><li>Takes payment from guests and pays you.</li><li>Keeps a service fee from each booking, set out in the agreement.</li><li>Helps when you and a guest can&apos;t agree.</li></ul></section>
      </div>
      <div><Btn kind="ghost" onClick={() => setOpen(true)}>Read the full agreement</Btn></div>
      <div className="k-form">
        <Tick id="agreed" on={draft.agreed} onChange={(agreed) => change({ agreed })} error={bad.agreed}>I&apos;ve read the agreement and I can sign it for {draft.name || "this business"}.</Tick>
        <Field label="Type your name to sign" autoComplete="off" value={draft.signed} error={bad.signed} onChange={(e) => change({ signed: e.target.value })} />
      </div>
      <FullAgreement open={open} onClose={() => setOpen(false)} onRead={() => { change({ agreed: true }); setOpen(false); toast("Agreement ticked"); }} />
    </>
  );
}

export const FullAgreement = ({ open, onClose, onRead }: { open: boolean; onClose: () => void; onRead: () => void }) => (
  <Sheet open={open} onClose={onClose} title="Vendor agreement" actions={<Btn onClick={onRead}>I&apos;ve read it</Btn>}>
    <Notice title="Sample wording">BRDRS&apos;s agreement goes here before launch.</Notice>
    <div className="mt-6 grid gap-5 leading-relaxed [&_h3]:mb-1 [&_h3]:font-bold [&_p]:text-(--soft)">
      <div><h3>Your listing</h3><p>You own your photos and words, and let BRDRS show them to travellers. You keep them accurate.</p></div>
      <div><h3>Bookings</h3><p>A booking you accept is a promise to the guest. The cancellation policy on your listing applies to both of you.</p></div>
      <div><h3>Money</h3><p>BRDRS collects payment, keeps its service fee and pays you the rest. The fee and the payout dates are set out in a schedule to this agreement.</p></div>
      <div><h3>If something goes wrong</h3><p>BRDRS may pause a listing while it looks into a safety, licence or payment problem. You can ask for any decision to be looked at again.</p></div>
      <div><h3>Leaving</h3><p>You can close your account. Bookings you&apos;ve accepted still need to be honoured or cancelled first.</p></div>
    </div>
  </Sheet>
);

function Review({ draft, missing, goTo }: { draft: Draft; missing: StepId[]; goTo: (s: StepId) => void }) {
  const t = typeOf(draft.type), c = countryOf(draft.country), partner = c.route === "partner";
  const rows: { step: StepId; name: string; text: ReactNode }[] = [
    { step: "business", name: "Your business", text: <>{draft.line}<br />{[draft.address, draft.city, c.name].filter(Boolean).join(", ")}{draft.also.trim() && <><br />Also in {draft.also.trim()}</>}{draft.link && <><br />{draft.link}</>}</> },
    { step: "you", name: "You", text: <>{draft.person}<br />{draft.email}, {LIVE ? fullPhone(draft.phone, draft.country) : `${c.dial} ${draft.phone}`}</> },
    ...(partner && LIVE ? [] : [{ step: "payouts" as const, name: "Getting paid", text: partner ? "Set up with our payment partner" : <>{draft.bank}, ending {draft.last4}<br />{draft.holder}</> }]),
    ...(partner ? [] : [{ step: "documents" as const, name: "Documents", text: [...papersFor(draft), ...EXTRAS.filter((id) => draft.docs[id]?.state === "ok")].map((id) => PAPERS[id].name).join(", ") }]),
    { step: "agreement", name: "The agreement", text: `Signed by ${draft.signed || draft.person}` },
  ];
  return (
    <>
      <div className="j-cover"><Photo src={photoOf(draft.type, draft.country)} focus={t.focus} sizes="(max-width: 800px) 100vw, 720px" eager /><h1 tabIndex={-1} className="outline-0">{draft.name || "Your business"}</h1><p>One last look, then it&apos;s ours to read.</p></div>
      {missing.length > 0 && <Notice tone="warn" title={missing.length === 1 ? "One part isn't finished" : `${missing.length} parts aren't finished`}>{missing.length === 1 ? "It's marked below. Finish it" : "They're marked below. Finish them"} and you can send this.</Notice>}
      <div className="j-look">
        {rows.map((r) => {
          const gap = missing.includes(r.step);
          return <section key={r.step}><div className="top"><h2>{r.name}</h2><button type="button" className="k-link min-h-11 cursor-pointer px-1" onClick={() => goTo(r.step)}>{gap ? "Finish this" : "Change"}<span className="sr-only">: {r.name}</span></button></div><p>{gap ? <span className="text-(--warn)">Something is missing here.</span> : r.text}</p></section>;
        })}
      </div>
      <p className="k-soft text-[15px] leading-relaxed">Something not right with these questions? <a href={CONTACT} className="k-link">Write to us</a> or <KitLink to="/join" className="k-link">save and close</KitLink>.</p>
    </>
  );
}

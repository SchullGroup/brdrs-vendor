"use client";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode, type RefObject } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { Btn, Field, FormAlert, Notice, Outcome, PickOne } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
import { useMe, type VendorMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { Ready } from "@/features/selling/ui";
import { useWorking } from "./application";
import { FullAgreement } from "./apply";
import { addBusiness, isApplication, useBusinesses } from "./businesses";
import { countryOf, moneyName, PAPERS, typeOf, type DocId } from "./data";
import { DocList, IfYouHaveIt } from "./documents";
import { EMPTY, finished, papersFor, problems, type Doc, type Draft, type Problems } from "./draft";
import { OwnerOnly } from "./owner-only";
import { Sentence, Tick } from "./parts";
import { DirectPayout, PartnerForm } from "./payouts";

export const AddBusiness = () => <OwnerOnly to="add a business" of={useSearchParams().get("application")}>{LIVE ? <Known /> : <PracticeForm />}</OwnerOnly>;

const blank = (country = "NG"): Draft => ({ ...EMPTY, type: "restaurant", country: countryOf(country).code, role: "owner", partner: "bank", docs: { id: { state: "ok", name: "Reused" } } });
const showFirst = (form: RefObject<HTMLFormElement | null>) => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true], [role=alert]")?.scrollIntoView({ block: "center" }));

function PracticeForm() {
  const router = useRouter(), { user } = useMe(), list = useBusinesses();
  const [d, setD] = useState<Draft>(() => blank(list[0]?.country));
  const [same, setSame] = useState(true), [tried, setTried] = useState(false), [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null), sent = useRef(false);
  // Next hides a page you leave instead of discarding it, so empty the form once it has been sent.
  useEffect(() => () => {
    setBusy(false);
    if (!sent.current) return;
    sent.current = false;
    setD((v) => blank(v.country));
    setTried(false);
  }, []);
  const change = (c: Partial<Draft>) => setD((v) => ({ ...v, ...c }));
  const c = countryOf(d.country);
  // An account can only be shared when it already takes this currency from BRDRS.
  const shared = c.route === "direct" ? list.find((b) => countryOf(b.country).code === c.code) : undefined, reuse = Boolean(shared && same);
  const all: Problems = { ...problems("business", d), ...(reuse ? {} : problems("payouts", d)), ...problems("documents", d), ...(d.agreed ? {} : { agreed: "Tick the box to agree." }) };
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (Object.keys(all).length) { setTried(true); showFirst(form); return; }
    setBusy(true);
    setTimeout(() => {
      const id = addBusiness({ name: d.name.trim(), type: typeOf(d.type).id, country: d.country, city: d.city.trim(), paid: reuse && shared ? shared.paid : c.route === "partner" ? "Payment partner" : `${d.bank}, ending ${d.last4}` });
      sent.current = true;
      router.push(`/status?business=${id}`);
      toast("Sent for review");
    }, 1100);
  };
  return <Screen form={form} d={d} bad={tried ? all : {}} change={change} onSend={send} shared={shared} same={same} onSame={setSame}
    onType={(type) => change({ type, docs: { id: d.docs.id } })} onDoc={(id, doc) => setD((v) => ({ ...v, docs: { ...v.docs, [id]: doc } }))}
    money={c.route === "partner" && <PartnerForm state={d.partner} country={d.country} onState={(partner) => change({ partner: partner === "none" ? "bank" : partner })} />}
    agree={<>The vendor agreement I signed covers {d.name.trim() || "this business"} too.</>} buttons={<><Btn type="submit" busy={busy}>{busy ? "Sending" : "Send for review"}</Btn><Btn kind="soft" to="/businesses">Not now</Btn></>}
    known={[[PAPERS.id.name, "Accepted with your first business"], [`${user.firstName} ${user.lastName}`.trim(), user.email], ["The vendor agreement", "Signed"]]} />;
}

const Known = () => <RealForm user={useMe().user} />;
/** Saved to BRDRS as an unfinished application from the first save, so it is in their list to come back to. */
export function RealForm({ user }: { user: Pick<VendorMe["user"], "firstName" | "lastName" | "email"> }) {
  const router = useRouter(), id = useSearchParams().get("application"), list = useBusinesses(), person = `${user.firstName} ${user.lastName}`.trim(), named = /\S\s+\S/.test(person);
  const { app, query, draft: d, change, save, pay, dropPay, setDoc, upload, submit, payTouched } = useWorking(id ? { id } : null, { mine: true, start: { type: "restaurant", country: countryOf(list.find((b) => b.country)?.country ?? "NG").code, role: "owner", person, email: user.email }, onStart: (made) => router.replace(`/businesses/new?application=${made.id}`) });
  const { busy, error, run, clear } = useSaving(), [picked, setSame] = useState<boolean | null>(null), [tried, setTried] = useState(false), [reading, setReading] = useState(false), form = useRef<HTMLFormElement>(null), number = useRef(""), sent = useRef(false);
  useEffect(() => () => { setTried(false); setSame(null); clear(); dropPay(); number.current = ""; sent.current = false; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- on the way out only
  const status = `/status?business=${id}`, asked = app?.standing === "action-needed", shut = app && app.standing !== "draft" && !asked;
  useEffect(() => { if (shut && !sent.current) router.replace(status); }, [shut, status, router]);

  const c = countryOf(d.country), saved = app?.payout && "sameAs" in app.payout ? app.payout.sameAs : undefined, usable = list.filter((b) => b.role === "OWNER" && !isApplication(b) && b.paid && countryOf(b.country).money === c.money);
  const shared = c.route === "direct" ? (usable.find((b) => b.id === saved) ?? usable[0]) : undefined, same = picked ?? (!app?.payout || Boolean(saved)), reuse = Boolean(shared && same);
  const all: Problems = { ...problems("business", d), ...problems("you", d), ...(c.route === "partner" ? {} : { ...(reuse ? {} : problems("payouts", d)), ...problems("documents", { ...d, docs: { ...d.docs, id: { state: "ok", name: "" } } }) }), ...(d.agreed ? {} : { agreed: "Tick the box to agree." }) };
  const keep = async () => {
    if (reuse && shared) { if (saved !== shared.id) { await save(); await pay({ sameAs: shared.id }); } }
    else if (c.route === "direct" && payTouched && finished("payouts", d)) { await save(); await pay({ number: number.current }); number.current = ""; }
    await save();
  };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (Object.keys(all).length) { setTried(true); showFirst(form); return; }
    sent.current = true;
    let at = id;
    // What BRDRS asked for is answered on its own page, and sent again from there.
    if (await run(async () => { await keep(); if (!asked) at = (await submit()).id; }, asked ? "Saved" : "Sent for review")) return router.push(`/status?business=${at}`);
    sent.current = false;
  };
  if (query.error instanceof ApiError && query.error.status === 404) return <Outcome mood="lost" title="We can't find that application" actions={<Btn to="/businesses">See your businesses</Btn>}>It may have been withdrawn.</Outcome>;
  const screen = <Screen form={form} d={d} bad={tried ? all : {}} change={change} onSend={(e) => void send(e)} shared={shared} same={same} onSame={setSame} onType={(type) => change({ type })} onDoc={setDoc} upload={upload} onNumber={(digits) => { number.current = digits; }} error={error}
    money={c.route === "partner" && <p className="k-soft leading-relaxed">We&apos;ll ask where to pay you once it&apos;s approved.</p>}
    you={<>{!named && <Field label="Your first and last name" autoComplete="name" value={d.person} error={tried ? all.person : undefined} onChange={(e) => change({ person: e.target.value })} />}<Field label={`Your mobile number (${c.dial})`} type="tel" autoComplete="tel-national" hint="In case we need to ask about it. It won’t go on the page." value={d.phone} error={tried ? all.phone : undefined} onChange={(e) => change({ phone: e.target.value })} /></>}
    onAgree={(agreed) => change({ agreed, signed: agreed ? d.person : "" })} agree={<>I agree to the vendor agreement for {d.name.trim() || "this business"}. <button type="button" className="k-link cursor-pointer" onClick={() => setReading(true)}>Read it</button></>}
    buttons={<><Btn type="submit" busy={busy}>{asked ? "Save my changes" : busy ? "Sending" : "Send for review"}</Btn>{asked ? <Btn kind="soft" disabled={busy} to={status}>Back</Btn> : <Btn kind="soft" disabled={busy} onClick={async () => { if (await run(keep, "Saved")) router.push("/businesses"); }}>Finish it later</Btn>}</>}
    known={[[PAPERS.id.name, "We don't need yours again"], [person || user.email, user.email]]} />;
  return <>{id ? <Ready what="this application" query={query}>{screen}</Ready> : screen}<FullAgreement open={reading} onClose={() => setReading(false)} onRead={() => { change({ agreed: true, signed: d.person }); setReading(false); }} /></>;
}

interface Shown {
  form: RefObject<HTMLFormElement | null>; d: Draft; bad: Problems; change: (c: Partial<Draft>) => void; onSend: (e: FormEvent) => void; onType: (type: Draft["type"]) => void; buttons: ReactNode; error?: string;
  /** A business paid in the same money, whose account this one could use too. */ shared?: { name: string; paid: string }; same: boolean; onSame: (same: boolean) => void; /** For countries where we don't pay a bank ourselves. */ money: ReactNode; onNumber?: (digits: string) => void;
  onDoc: (id: DocId, doc: Doc) => void; upload?: ComponentProps<typeof DocList>["upload"]; you?: ReactNode; agree: ReactNode; onAgree?: (agreed: boolean) => void; known: string[][];
}
/** The second business and every one after it: BRDRS already knows the owner, so this only asks about the business. */
function Screen({ form, d, bad, change, onSend, onType, buttons, error, shared, same, onSame, money, onNumber, onDoc, upload, you, agree, onAgree = (agreed) => change({ agreed }), known }: Shown) {
  const c = countryOf(d.country), papers = papersFor(d).filter((id) => id !== "id");
  const text = (k: "name" | "line" | "address" | "city") => ({ value: d[k], error: bad[k], onChange: (e: { target: { value: string } }) => change({ [k]: e.target.value }) });
  return (
    <div className="j-plain grid gap-12">
      <header className="grid gap-5"><Sentence lead="I also run" type={typeOf(d.type).id} country={d.country} onType={onType} onCountry={(country) => { change({ country, method: "bank", bank: "", holder: "", last4: "", partner: "bank" }); onSame(true); }} /><p className="j-lead">We already know you, so this is only about the business. It gets its own review, and your other businesses carry on as they are.</p></header>
      <div className="j-split">
        <form ref={form} className="grid gap-12" onSubmit={onSend} noValidate>
          <section className="k-form"><h2 className="k-h2">The business</h2><Field label="Business name" {...text("name")} /><Field label="What it does, in one line" placeholder={typeOf(d.type).line} maxLength={90} {...text("line")} /><div className="k-two"><Field label="Street and area" {...text("address")} /><Field label="Town or city" placeholder={c.city} {...text("city")} /></div>{you}</section>
          <section className="grid gap-5"><h2 className="k-h2">Getting paid</h2>
            {shared && <PickOne label="Which account" value={same ? "same" : "new"} onPick={(v) => onSame(v === "same")} items={[{ id: "same", title: `The same account as ${shared.name}`, note: shared.paid }, { id: "new", title: "A different account", note: `One that takes ${moneyName(c.money)}` }]} />}
            {c.route === "partner" ? <>{money}{bad.partner && <Notice tone="bad" title={bad.partner} alert />}</> : !(shared && same) && <DirectPayout key={d.country} pay={d} bad={bad} onChange={change} onNumber={onNumber} />}</section>
          {c.route === "direct" && <section className="grid gap-3"><h2 className="k-h2">Its documents</h2>{bad.docs && <Notice tone="bad" title={bad.docs} alert />}<DocList ids={papers} docs={d.docs} onDoc={onDoc} upload={upload} /><div className="mt-4"><IfYouHaveIt docs={d.docs} onDoc={onDoc} upload={upload} /></div></section>}
          <section className="k-form"><Tick id="agree-again" on={d.agreed} onChange={onAgree} error={bad.agreed}>{agree}</Tick><FormAlert message={error ?? ""} /><div className="k-acts">{buttons}</div></section>
        </form>
        <aside className="self-start rounded-(--r-lg) bg-(--surface) p-7 lg:sticky lg:top-7"><h2 className="k-h2 mb-4">Already sorted</h2><ul className="grid grid-cols-1 gap-4 leading-snug">{known.map(([name, note]) => <li key={name} className="flex gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0 text-(--good)" /><span className="min-w-0"><b className="font-semibold">{name}</b><small className="k-soft block truncate text-[14.5px]">{note}</small></span></li>)}</ul></aside>
      </div>
    </div>
  );
}

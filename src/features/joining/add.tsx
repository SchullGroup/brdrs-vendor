"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Btn, Field, Notice, PickOne } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { addBusiness, useBusinesses } from "./businesses";
import { countryOf, moneyName, PAPERS, typeOf, type DocId } from "./data";
import { DocList, IfYouHaveIt } from "./documents";
import { EMPTY, papersFor, problems, type Draft, type Problems } from "./draft";
import { OwnerOnly } from "./owner-only";
import { Sentence, Tick } from "./parts";
import { DirectPayout, PartnerForm } from "./payouts";

export const AddBusiness = () => <OwnerOnly to="add a business"><Form /></OwnerOnly>;

const blank = (country = "NG"): Draft => ({ ...EMPTY, type: "restaurant", country: countryOf(country).code, role: "owner", partner: "bank", docs: { id: { state: "ok", name: "Reused" } } });

/** The second business and every one after it: BRDRS already knows the owner, so this only asks about the business. */
function Form() {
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
  const c = countryOf(d.country), papers = papersFor(d).filter((id) => id !== "id");
  // An account can only be shared when it already takes this currency from BRDRS.
  const shared = c.route === "direct" ? list.find((b) => countryOf(b.country).code === c.code) : undefined, reuse = Boolean(shared && same);
  const all: Problems = { ...problems("business", d), ...(reuse ? {} : problems("payouts", d)), ...problems("documents", d), ...(d.agreed ? {} : { agreed: "Tick the box to agree." }) };
  const bad: Problems = tried ? all : {};
  const text = (k: "name" | "line" | "address" | "city") => ({ value: d[k], error: bad[k], onChange: (e: { target: { value: string } }) => change({ [k]: e.target.value }) });
  /** TODO(backend): send the business for its own review. BRDRS then emails V3, "under review". */
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (Object.keys(all).length) { setTried(true); requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true], [role=alert]")?.scrollIntoView({ block: "center" })); return; }
    setBusy(true);
    setTimeout(() => {
      const id = addBusiness({ name: d.name.trim(), type: typeOf(d.type).id, country: d.country, city: d.city.trim(), paid: reuse && shared ? shared.paid : c.route === "partner" ? "Payment partner" : `${d.bank}, ending ${d.last4}` });
      sent.current = true;
      router.push(`/status?business=${id}`);
      toast("Sent for review");
    }, 1100);
  };
  return (
    <div className="j-plain grid gap-12">
      <header className="grid gap-5"><Sentence lead="I also run" type={typeOf(d.type).id} country={d.country} onType={(type) => change({ type, docs: { id: d.docs.id } })} onCountry={(country) => { change({ country, method: "bank", bank: "", holder: "", last4: "", partner: "bank" }); setSame(true); }} /><p className="j-lead">We already know you, so this is only about the business. It gets its own review, and your other businesses carry on as they are.</p></header>
      <div className="j-split">
        <form ref={form} className="grid gap-12" onSubmit={send} noValidate>
          <section className="k-form"><h2 className="k-h2">The business</h2><Field label="Business name" {...text("name")} /><Field label="What it does, in one line" placeholder={typeOf(d.type).line} maxLength={90} {...text("line")} /><div className="k-two"><Field label="Street and area" {...text("address")} /><Field label="Town or city" placeholder={c.city} {...text("city")} /></div></section>
          <section className="grid gap-5"><h2 className="k-h2">Getting paid</h2>
            {shared && <PickOne label="Which account" value={same ? "same" : "new"} onPick={(v) => setSame(v === "same")} items={[{ id: "same", title: `The same account as ${shared.name}`, note: shared.paid }, { id: "new", title: "A different account", note: `One that takes ${moneyName(c.money)}` }]} />}
            {c.route === "partner" ? <><PartnerForm state={d.partner} country={d.country} onState={(partner) => change({ partner: partner === "none" ? "bank" : partner })} />{bad.partner && <Notice tone="bad" title={bad.partner} alert />}</> : !reuse && <DirectPayout key={d.country} pay={d} bad={bad} onChange={change} />}</section>
          {c.route === "direct" && <section className="grid gap-3"><h2 className="k-h2">Its documents</h2>{bad.docs && <Notice tone="bad" title={bad.docs} alert />}<DocList ids={papers} docs={d.docs} onDoc={(id: DocId, doc) => setD((v) => ({ ...v, docs: { ...v.docs, [id]: doc } }))} /><div className="mt-4"><IfYouHaveIt docs={d.docs} onDoc={(id: DocId, doc) => setD((v) => ({ ...v, docs: { ...v.docs, [id]: doc } }))} /></div></section>}
          <section className="k-form"><Tick id="agree-again" on={d.agreed} onChange={(agreed) => change({ agreed })} error={bad.agreed}>The vendor agreement I signed covers {d.name.trim() || "this business"} too.</Tick><div className="k-acts"><Btn type="submit" busy={busy}>{busy ? "Sending" : "Send for review"}</Btn><Btn kind="soft" to="/businesses">Not now</Btn></div></section>
        </form>
        <aside className="self-start rounded-(--r-lg) bg-(--surface) p-7 lg:sticky lg:top-7"><h2 className="k-h2 mb-4">Already sorted</h2><ul className="grid grid-cols-1 gap-4 leading-snug">{[[PAPERS.id.name, "Accepted with your first business"], [`${user.firstName} ${user.lastName}`.trim(), user.email], ["The vendor agreement", "Signed"]].map(([name, note]) => <li key={name} className="flex gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0 text-(--good)" /><span className="min-w-0"><b className="font-semibold">{name}</b><small className="k-soft block truncate text-[14.5px]">{note}</small></span></li>)}</ul></aside>
      </div>
    </div>
  );
}

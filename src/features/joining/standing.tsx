"use client";
/* Where a business stands with BRDRS, on the real backend: an application, and then the business it became. */
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Btn, Confirm, FormAlert, Lines, Notice, Outcome, TextArea, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { Mascot } from "@/kit/Mascot";
import { useAcrossPayouts } from "@/lib/api/across";
import { useBusinessRows } from "@/lib/api/businesses";
import { api } from "@/lib/api/client";
import { useApplication, useJoining, type Application, type Pass } from "@/lib/api/joining";
import { useMe } from "@/lib/api/me";
import { cameBack } from "@/lib/api/payments";
import type { Insurance } from "@/lib/api/settings";
import type { Verification } from "@/lib/api/verification";
import { formatMoney } from "@/lib/format";
import { useSaving } from "@/lib/saving";
import { uploadPrivateFile } from "@/lib/upload";
import { Ready } from "@/features/selling/ui";
import { useOpenBusiness } from "./all";
import { forgetLink, useWorking } from "./application";
import { findBusiness, isApplication, LOOK, useBusinesses, type Business } from "./businesses";
import { CONTACT, day, PAPERS } from "./data";
import { DocRow } from "./documents";
import { STEP_NAME, type Doc } from "./draft";
import { Photo, useFreshPage } from "./parts";
import { Effects, pim, Question, Said, Title } from "./standing-parts";

/* ---------- An application ---------- */
type Props = { app: Application; pass: Pass; b: { name: string; country: string }; /** This page, and where the answers are changed. */ here: string; edit: string; /** The owner, signed in. Anybody else has only their private link. */ mine: boolean };

export function ApplicationStatus({ app, pass }: { app: Application; pass: Pass }) {
  const mine = !pass.key, appealing = useSearchParams().get("show") === "appeal" && app.standing === "not-approved";
  const parts: Props = { app, pass, mine, b: { name: app.answers.name || "Your new business", country: app.answers.country ?? "" }, here: mine ? `/status?business=${app.id}` : "/join", edit: mine ? `/businesses/new?application=${app.id}` : "/join/apply" };
  useFreshPage(`${app.standing}${appealing}`);
  switch (app.standing) {
    case "draft": return <Unfinished {...parts} />;
    case "under-review": case "resent": return <Reviewing {...parts} />;
    case "action-needed": return <Asked {...parts} />;
    case "approved": case "appeal-approved": return <Approved {...parts} />;
    case "not-approved": return appealing ? <Appeal {...parts} /> : <TurnedDown {...parts} />;
    case "appeal-sent": return <AppealSent {...parts} />;
    case "appeal-declined": return <AppealDeclined {...parts} />;
    case "withdrawn": return <Withdrawn {...parts} />;
  }
}

const Again = ({ mine, children }: { mine: boolean; children: ReactNode }) => <KitLink to={mine ? "/businesses/new" : "/join?show=new"} className="k-link">{children}</KitLink>;

function Withdraw({ pass, b }: Props) {
  const [sure, setSure] = useState(false), { withdraw } = useJoining(), { busy, error, run } = useSaving();
  return (
    <>
      <Btn kind="ghost" onClick={() => setSure(true)}>Withdraw it</Btn>
      <Confirm open={sure} onClose={() => setSure(false)} title={`Withdraw ${b.name}?`} action="Withdraw it" danger busy={busy} onConfirm={async () => { if (await run(() => withdraw(pass))) setSure(false); }}>We&apos;ll stop looking at it and delete the payout details you gave us. To join later, you&apos;d start again.<FormAlert message={error} /></Confirm>
    </>
  );
}
const Withdrawn = ({ b, mine }: Props) => <Outcome mood="asleep" title={`You've withdrawn ${b.name}`} actions={mine ? <Btn to="/businesses">See your businesses</Btn> : <Btn to="/join?show=new" onClick={forgetLink}>Start again</Btn>}>We won&apos;t look at it, and nobody can see or book it.</Outcome>;

function Unfinished(p: Props) {
  const left = [...new Set(p.app.problems.map((x) => x.step))];
  return (
    <div className="grid max-w-3xl gap-9">
      <Title b={p.b} standing="draft" title="Not sent yet">We&apos;ve kept everything you&apos;ve filled in. Finish it and send it when you&apos;re ready.</Title>
      {left.length > 0 && <section><h2 className="k-h2 mb-2">Still to do</h2><Effects rows={left.map((s) => [STEP_NAME[s], p.app.problems.filter((x) => x.step === s).map((x) => x.message).join(" ")])} /></section>}
      <div className="k-acts"><Btn to={p.edit}>Carry on</Btn><Withdraw {...p} /></div>
    </div>
  );
}

function Reviewing(p: Props) {
  const { app, b } = p, again = app.standing === "resent";
  return (
    <div className="j-split">
      <div className="grid gap-12">
        <Title b={b} standing={app.standing as "resent"} title={again ? "Got it. We're reading it again" : "We're reading it now"}>We&apos;ll email {app.answers.email} as soon as there&apos;s a decision, and it&apos;ll show here too. There&apos;s nothing you need to do.</Title>
        <section><h2 className="k-h2 mb-6">What happens now</h2><Timeline items={[
          { state: "done", title: again ? "You sent your changes" : "You sent your application", note: app.submittedAt && day(app.submittedAt) },
          { state: "now", title: again ? "We check what you changed" : "We check your details and documents", note: "If something's missing, we'll say exactly what." },
          { title: "You hear from us", note: "Approved, or one more thing to fix." },
        ]} /></section>
        <div className="flex flex-wrap items-center gap-4"><p className="k-soft">Your number for this is {app.reference}.</p><Withdraw {...p} /></div>
      </div>
      <aside className="justify-self-center"><Mascot mood="waiting" size={230} world={pim(b)} /></aside>
    </div>
  );
}

const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six"];
function Asked(p: Props) {
  const { app, pass, b, edit } = p, { draft, setDoc, upload, submit } = useWorking(pass), { answer } = useJoining(), { busy, error, run } = useSaving();
  // One of theirs from before we asked doesn't count, even if it was fine then.
  const fresh = (kind: string) => app.papers.find((x) => x.kind === kind && app.decidedAt && x.sentAt > app.decidedAt);
  const need = app.changes.filter((c) => c.paper || c.question), fixed = need.filter((c) => (c.paper ? fresh(c.paper) : c.answer)).length, n = app.changes.length;
  return (
    <div className="j-split">
      <div className="grid gap-10">
        <Title b={b} standing="action-needed" title={n === 1 ? "One thing and you're there" : `${COUNT[n] ?? n} things and you're there`}>Fix {n === 1 ? "this" : "these"} and send it again. You won&apos;t fill anything in twice.</Title>
        {app.changes.map((c) => {
          if (c.paper) { const doc = draft.docs[c.paper], done = fresh(c.paper); return <section key={c.id}><h2 className="k-h2 mb-1">{c.title}</h2><ul className="j-docs"><DocRow name={PAPERS[c.paper].name} ask={PAPERS[c.paper].ask} note={!done && (!doc || ["ok", "refused"].includes(doc.state)) ? c.note : undefined} doc={!done && doc?.state === "ok" ? { ...doc, state: "refused" } : doc} onDoc={(d) => setDoc(c.paper!, d)} send={(...file) => upload(c.paper!, ...file)} /></ul></section>; }
          if (c.question) return <Question key={c.id} title={c.title} ask={<>{c.note && <>{c.note}<br /></>}{c.question}</>} answer={c.answer ?? ""} onSave={(text) => answer(pass, c.id, text)} />;
          return <section key={c.id} className="grid gap-4"><h2 className="k-h2">{c.title}</h2><Said>{c.note}</Said><div><Btn kind="soft" to={edit}>Change my answers</Btn></div></section>;
        })}
        <FormAlert message={error} />
        <div className="flex flex-wrap items-center gap-4"><Btn onClick={() => run(submit, "Sent again")} busy={busy} disabled={fixed < need.length}>{busy ? "Sending" : "Send it again"}</Btn>{need.length > 0 && <span className="k-soft" aria-live="polite">{fixed === need.length ? "All fixed." : `${fixed} of ${need.length} fixed`}</span>}</div>
      </div>
      <aside className="grid gap-8"><div className="justify-self-center max-[999px]:hidden"><Mascot mood="looking" size={210} world={pim(b)} /></div><p className="k-soft leading-relaxed">Not sure what we mean? <a href={CONTACT} className="k-link">Ask us</a>. You can also <KitLink to={edit} className="k-link">look over the rest of your answers</KitLink>.</p><div><Withdraw {...p} /></div></aside>
    </div>
  );
}

const Approved = ({ app, b }: Props) => (
  <div className="j-split">
    <div className="grid gap-9">
      <Title b={b} standing="approved" title={app.standing === "appeal-approved" ? "You were right. You're in" : "You're in"}>{b.name} is approved. We&apos;ve emailed {app.answers.email} with how to sign in. Then add your first listing and open your dates, and travellers can book.</Title>
      {app.appeal?.answer && <Said>{app.appeal.answer}</Said>}
      <div><Btn to="/login">Sign in</Btn></div>
    </div>
    <div className="justify-self-center"><Mascot mood="happy" size={230} world={pim(b)} /></div>
  </div>
);

const TurnedDown = ({ app, b, here, mine }: Props) => (
  <div className="j-split">
    <div className="grid gap-10">
      <Title b={b} standing="not-approved" title="We can't approve this one yet">It isn&apos;t open, and nobody can see or book it. Here&apos;s why, and what you can do.</Title>
      {app.reason && <Said>{app.reason}</Said>}
      <section className="grid gap-4"><h2 className="k-h2">If we&apos;ve got it wrong</h2><p className="k-soft max-w-[58ch] leading-relaxed">Tell us what we missed and add anything that shows it. Somebody who wasn&apos;t part of the first decision will look. You can ask once.</p><div className="k-acts"><Btn to={`${here}${mine ? "&" : "?"}show=appeal`}>Ask us to look again</Btn><Btn kind="soft" href={CONTACT}>Write to us instead</Btn></div></section>
      <section className="grid gap-2"><h2 className="k-h2">If we&apos;ve got it right</h2><p className="k-soft max-w-[58ch] leading-relaxed">Put it right first, then <Again mine={mine}>apply again</Again>.{mine && " Your other businesses on BRDRS aren't affected."}</p></section>
    </div>
    <div className="justify-self-center max-[999px]:row-start-1"><Mascot mood="oops" size={230} world={pim(b)} /></div>
  </div>
);

function Appeal({ pass, b, here }: Props) {
  const router = useRouter(), { appeal } = useJoining(), { busy, error, run } = useSaving(), [why, setWhy] = useState(""), [doc, setDoc] = useState<Doc>(), [tried, setTried] = useState(false), short = why.trim().length < 20;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!short && (await run(() => appeal(pass, why.trim(), doc?.key ? { name: doc.name, objectKey: doc.key } : undefined)))) router.replace(here);
  };
  return (
    <form className="grid max-w-3xl gap-9" onSubmit={send} noValidate>
      <Title b={b} standing="not-approved" title="What did we miss?">Write it the way you&apos;d say it. Start with what we got wrong, then what shows it.</Title>
      <TextArea label="What we should know" rows={7} maxLength={3000} value={why} onChange={(e) => setWhy(e.target.value)} error={tried && short ? "Write a sentence or two so we know what to look at." : undefined} />
      <ul className="j-docs"><DocRow name="Something that shows it" ask="Optional. A certificate, lease, bill or letter." doc={doc} onDoc={setDoc} send={(file, onProgress) => uploadPrivateFile(file, { folder: "vendorApplications", onProgress })} /></ul>
      <FormAlert message={error} />
      <div className="k-acts"><Btn type="submit" busy={busy} disabled={doc?.state === "uploading"}>{busy ? "Sending" : "Send my appeal"}</Btn><Btn kind="soft" to={here}>Not now</Btn></div>
    </form>
  );
}
const AppealSent = ({ app, b }: Props) => (
  <div className="j-split">
    <div className="grid gap-11">
      <Title b={b} standing="appeal-sent" title="We'll look at it again">Your appeal is with us. We&apos;ll email {app.answers.email} when it&apos;s decided, either way.</Title>
      <section><h2 className="k-h2 mb-6">Where it is</h2><Timeline items={[{ state: "done", title: "First decision", note: `Not approved${app.decidedAt ? `, ${day(app.decidedAt)}` : ""}` }, { state: "done", title: "You asked us to look again", note: app.appeal && day(app.appeal.sentAt) }, { state: "now", title: "We read what you sent", note: "Along with everything in your first application." }, { title: "A final answer" }]} /></section>
      {app.appeal && <section><h2 className="k-h2 mb-2">What you told us</h2><p className="k-soft max-w-[62ch] leading-relaxed whitespace-pre-line">{app.appeal.text}</p></section>}
    </div>
    <div className="justify-self-center"><Mascot mood="waiting" size={230} world={pim(b)} /></div>
  </div>
);
const AppealDeclined = ({ app, b, mine }: Props) => (
  <div className="grid max-w-3xl gap-10">
    <Title b={b} standing="appeal-declined" title="Our answer is still no">We read everything you sent. This decision is final for this application, and here&apos;s the reason.</Title>
    {app.appeal?.answer && <Said>{app.appeal.answer}</Said>}
    <div className="k-acts"><Btn to={mine ? "/businesses/new" : "/join?show=new"}>Start a new application</Btn><Btn kind="soft" href={CONTACT}>Talk to someone</Btn></div>
  </div>
);

/* ---------- A business that is on BRDRS ---------- */
export function RealStatus() {
  const rows = useBusinessRows(), list = useBusinesses(), me = useMe(), id = useSearchParams().get("business");
  // Our emails about an application open this page without saying which business it was.
  const b = id ? list.find((x) => x.id === id || x.application === id) : (list.find((x) => x.standing === "action-needed") ?? list.find(isApplication) ?? findBusiness(list, me.vendor.id));
  return (
    <Ready what="your businesses" query={rows}>
      {!b ? <Outcome mood="lost" title="We can't find that business" actions={<Btn to="/businesses">See your businesses</Btn>}>It may have been withdrawn, removed, or handed to someone else.</Outcome> : isApplication(b) ? <Mine key={b.id} id={b.id} /> : <Open key={b.id} b={b} />}
    </Ready>
  );
}
export function Mine({ id }: { id: string }) {
  const query = useApplication({ id });
  return <Ready what="this application" query={query}>{query.data && <ApplicationStatus app={query.data} pass={{ id }} />}</Ready>;
}

function Open({ b }: { b: Business }) {
  const open = useOpenBusiness(), owner = b.role === "OWNER", answer = useApplication(b.application && b.standing === "appeal-approved" ? { id: b.application } : null).data?.appeal?.answer;
  useFreshPage(b.standing);
  if (b.off && LOOK[b.standing].tone === "good") return (
    <Outcome mood="asleep" title={b.off.state === "closing" ? `${b.name} is closing` : `${owner ? "You've paused " : ""}${b.name}${owner ? "" : " is paused"}`} actions={owner && <Btn onClick={() => open(b.id, "/settings/close")}>{b.off.state === "closing" ? "See what happens now" : "Turn it back on"}</Btn>}>
      Travellers can&apos;t find or book it{b.off.until ? ` until ${day(b.off.until)}` : ""}. Bookings it already has still go ahead.
    </Outcome>
  );
  if (b.role === "FRONT_DESK" && !b.standing.startsWith("paused")) return <InOrder b={b} />;
  switch (b.standing) {
    case "approved": case "appeal-approved": return (
      <div className="j-split">
        <div className="grid gap-9">
          <Title b={b} standing="approved" title={b.standing === "approved" ? "You're in" : "You were right. You're in"}>{b.name} is approved. Add its first listing and open its dates, and travellers can find and book it.</Title>
          {answer && <Said>{answer}</Said>}
          <div className="k-acts"><Btn onClick={() => open(b.id, "/listings/new")}>Add a listing</Btn><Btn kind="soft" onClick={() => open(b.id, "/bookings/availability")}>Open its dates</Btn></div>
        </div>
        <div className="justify-self-center"><Mascot mood="happy" size={230} world={pim(b)} /></div>
      </div>
    );
    case "paused": case "paused-sent": return (
      <div className="grid max-w-4xl gap-11">
        {b.standing === "paused" ? <Title b={b} standing="paused" title={`${b.name} is paused`}>New bookings are off for now. {owner ? "This is why, what it changes, and what sorts it out." : "BRDRS is sorting it out with the owner."}</Title> : <Title b={b} standing="paused-sent" title="We have what you sent">{b.name} stays paused while we check it. We&apos;ll email you when there&apos;s an answer.</Title>}
        {owner && b.why && <Said>{b.why}</Said>}
        <section><h2 className="k-h2 mb-2">What this changes</h2><Effects rows={[["Your page", "Hidden. Nobody can find it or book it."], ["Bookings you have", "They still stand."], ["Your money", "Payouts wait until this is sorted. Nothing is lost."], ["Your other businesses", "Not affected."]]} /></section>
        {owner ? <div className="k-acts"><Btn onClick={() => open(b.id, "/settings/close")}>{b.standing === "paused" ? "Send us what we asked for" : "See what I sent"}</Btn><Btn kind="soft" onClick={() => open(b.id, "/bookings")}>See my bookings</Btn></div> : <p className="k-soft">Only the owner can send us what we asked for.</p>}
      </div>
    );
    case "reinstated": return (
      <div className="grid max-w-3xl gap-9">
        <Title b={b} standing="reinstated" title={`${b.name} is open again`}>Everything that was on sale before is back. Travellers can find and book it, and payouts carry on as before.</Title>
        <div className="k-acts"><Btn onClick={() => open(b.id, "/bookings/availability")}>Check my dates</Btn><Btn kind="soft" onClick={() => open(b.id, "/listings")}>See my listings</Btn></div>
      </div>
    );
    case "payout-rejected": return <CameBack b={b} />;
    case "payout-checking": return (
      <div className="grid max-w-3xl gap-9">
        <Title b={b} standing="payout-checking" title="We're checking your new account">Guests can keep booking. Money that&apos;s waiting goes out with the next payout once the account is confirmed.</Title>
        <Timeline items={[{ state: "done", title: "You gave us new details" }, { state: "now", title: "We confirm the name and number" }, { title: "Payouts carry on" }]} />
        <div><Btn kind="soft" onClick={() => open(b.id, "/payments/payouts")}>See my payouts</Btn></div>
      </div>
    );
    default: return <InOrder b={b} />;
  }
}

function CameBack({ b }: { b: Business }) {
  const open = useOpenBusiness(), back = cameBack(useAcrossPayouts([b.id]).each[0]?.data);
  return (
    <div className="grid max-w-3xl gap-9">
      <Title b={b} standing="payout-rejected" title="The bank sent our payment back">You&apos;re still open and guests can still book. We just can&apos;t pay you until the account details are right.</Title>
      {back && <Notice tone="bad" title={`${formatMoney(back.netAmount, back.currency)} came back`}>Check the name and number against what your bank has. It goes out again once we&apos;ve checked the new details.</Notice>}
      <div className="k-acts">{b.role === "OWNER" && <Btn onClick={() => open(b.id, "/payments/fix")}>Fix the account</Btn>}<Btn kind="soft" onClick={() => open(b.id, "/payments/payouts")}>See my payouts</Btn></div>
    </div>
  );
}

const SAYS = { APPROVED: "Accepted", SUBMITTED: "Being checked", REJECTED: "We need this again", NOT_SUBMITTED: "Not added yet" } as const;
/** Everything BRDRS holds on a business, and what's missing. */
function InOrder({ b }: { b: Business }) {
  const open = useOpenBusiness(), owner = b.role === "OWNER";
  const query = useQuery({
    queryKey: ["businesses", "checks", b.id], enabled: owner,
    queryFn: async () => { const [papers, insurance] = await Promise.all([api.get<Verification>("/vendor/verification", { vendorId: b.id }), api.get<Insurance>("/vendor/settings/insurance", { vendorId: b.id })]); return { papers, insurance }; },
  });
  const { papers, insurance } = query.data ?? {}, many = (papers?.branches.length ?? 0) > 1;
  const docs = papers?.branches.flatMap((x) => x.requiredDocuments.map((d) => ({ name: many ? `${d.label}, ${x.branchName}` : d.label, status: d.status }))) ?? [], missing = docs.some((d) => d.status === "NOT_SUBMITTED" || d.status === "REJECTED") || !b.paid;
  if (!owner) return <div className="grid gap-9"><Title b={b} standing="live" title={`${b.name} is open`}>BRDRS deals with the owner about its papers and payouts.</Title><div><Btn kind="soft" onClick={() => open(b.id)}>Open in the portal</Btn></div></div>;
  return (
    <Ready what={b.name} query={query}>
      <div className="j-split">
        <div className="grid gap-9">
          <Title b={b} standing="live" title={missing ? "A few things to add" : "Everything's in order"}>{missing ? `${b.name} is open. What we don't have yet is below.` : `${b.name} is open and BRDRS needs nothing from you.`}</Title>
          <Lines rows={[...docs.map((d) => ({ label: d.name, value: SAYS[d.status] })), { label: "Public liability insurance", value: !insurance?.insured ? "None. You don't need it" : insurance.expired ? "It has run out" : insurance.expiresOn ? `Until ${day(insurance.expiresOn)}` : "Added" }, { label: "Paid to", value: b.paid || "No account yet" }]} />
          <div className="k-acts"><Btn kind="soft" to={`/businesses/manage?id=${b.id}`}>Manage this business</Btn><Btn kind="ghost" onClick={() => open(b.id, "/listing/verification")}>See its documents</Btn>{!b.paid && <Btn kind="ghost" onClick={() => open(b.id, "/payments/payout-settings")}>Add a payout account</Btn>}</div>
        </div>
        <div className="j-seg max-[999px]:hidden"><Photo src={b.img} sizes="420px" eager /></div>
      </div>
    </Ready>
  );
}

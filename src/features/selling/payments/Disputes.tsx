"use client";
import { useState, type ReactNode } from "react";
import { FileCheck2, X } from "lucide-react";
import { at } from "@/components/bookings/status";
import { Failed, Loaded, Pager } from "@/components/parts";
import { ViewOnlyNote } from "@/components/shell/access";
import { Btn, Empty, FormAlert, Lines, Notice, Page, Pills, RowLink, Status, TextArea, Timeline, type Tone } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
import { useCan, useMe } from "@/lib/api/me";
import { useCase, useCaseAction, useCases, type CaseDetail, type CaseRow, type CaseStatus } from "@/lib/api/payments";
import { formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { tooSoon } from "@/lib/tooSoon";
import { uploadPrivateFile, UploadError } from "@/lib/upload";
import { day, firstName, longDay, plural, useParam, useShow } from "../lib";
import { Confirm, Group, Ready, Split } from "../ui";

type State = "answer" | "review" | "won" | "lost" | "accepted";
const STATE: Partial<Record<CaseStatus, State>> = { RESPONSE_DUE: "answer", UNDER_REVIEW: "review", WON: "won", LOST: "lost", ACCEPTED: "accepted" };
const stateOf = (d: { status: CaseStatus }) => STATE[d.status] ?? "review";
const SAY: Record<State, { name: string; tone: Tone }> = { answer: { name: "Needs your answer", tone: "bad" }, review: { name: "Being looked at", tone: "warn" }, won: { name: "Settled for you", tone: "good" }, lost: { name: "Settled for the guest", tone: "plain" }, accepted: { name: "You refunded it", tone: "plain" } };
const LATE = <Status tone="warn">Time’s up</Status>;
const back = { to: "/payments/disputes", label: "Disputes" };

export function DisputesPage() {
  const show = useShow(), all = useCases({ filter: "all", page: 1, limit: 100 }, !LIVE);
  if (LIVE) return <Ready what="your disputes" area="PAYMENTS"><LiveDisputes /></Ready>;
  return <Ready what="disputes" area="PAYMENTS"><Loaded query={all} what="your disputes">{(data) => <Disputes list={show === "empty" ? [] : data.cases.filter((c) => c.kind === "DISPUTE")} />}</Loaded></Ready>;
}
function LiveDisputes() {
  const [openPage, setOpenPage] = useState(1), [closedPage, setClosedPage] = useState(1), [now] = useState(() => new Date().toISOString());
  const open = useCases({ filter: "open", kind: "DISPUTE", page: openPage, limit: 20 }), closed = useCases({ filter: "closed", kind: "DISPUTE", page: closedPage, limit: 20 });
  const pager = (q: typeof open, page: number, set: (page: number) => void) => ({ total: q.data?.pagination.total ?? 0, more: <Pager label="Dispute pages" page={page} totalPages={q.data?.pagination.totalPages ?? 1} onPage={set} /> });
  return <Ready what="your disputes" query={[open, closed]}><Disputes list={[...(open.data?.cases ?? []), ...(closed.data?.cases ?? [])]} now={now} open={pager(open, openPage, setOpenPage)} closed={pager(closed, closedPage, setClosedPage)} /></Ready>;
}
const lateBy = (d: CaseRow, now?: string) => stateOf(d) === "answer" && !!now && !!d.respondBy && d.respondBy <= now;
type Paged = { total: number; more: ReactNode };
function Disputes({ list, now, ...pages }: { list: CaseRow[]; now?: string; open?: Paged; closed?: Paged }) {
  const [which, setWhich] = useState<"open" | "closed">("open"), money = (d: CaseRow) => formatMoney(d.amount, d.currency);
  const open = list.filter((d) => d.isOpen), closed = list.filter((d) => !d.isOpen), rows = which === "open" ? open : closed, first = open.filter((d) => stateOf(d) === "answer" && !lateBy(d, now)).sort((a, b) => (a.respondBy ?? "").localeCompare(b.respondBy ?? ""))[0];
  return (
    // TODO(copy): what happens when a vendor doesn't answer, and how long a bank takes.
    <Page title="Disputes" intro="When a guest questions a payment, we keep that money to one side until it’s settled.">
      {first && <Notice tone="warn" title={first.respondBy ? `Answer by ${longDay(first.respondBy)}` : "Waiting for your answer"} actions={<Btn small kind="white" to={`/payments/dispute?id=${first.id}`}>Answer now</Btn>}>{first.guestName} is disputing {money(first)}. Without your side of it, the decision rests on what they said.</Notice>}
      {list.length ? <>
        <Pills label="Show" value={which} onPick={setWhich} items={[{ id: "open", name: `Open ${pages.open?.total ?? open.length}` }, { id: "closed", name: `Settled ${pages.closed?.total ?? closed.length}` }]} />
        {rows.length ? <div className="k-card flush">{rows.map((d) => <RowLink key={d.id} to={`/payments/dispute?id=${d.id}`} title={`${d.guestName}, ${money(d)}`} note={`${d.reason}. ${d.openedAt ? `Opened ${day(d.openedAt)}` : `Booking ${d.bookingReference}`}`} end={lateBy(d, now) ? LATE : <Status tone={SAY[stateOf(d)].tone}>{SAY[stateOf(d)].name}</Status>} />)}</div> : <p className="k-soft">Nothing here.</p>}
        {pages[which]?.more}
      </> : <Notice tone="good" title="You have no disputes" actions={<Btn small kind="white" to="/payments/earnings">See your earnings</Btn>}>Clear photos, honest descriptions and quick replies keep it that way.</Notice>}
    </Page>
  );
}

const proof = async (f: File) => ({ name: f.name, objectKey: await uploadPrivateFile(f, { folder: "vendorDisputes" }) });
type Dispute = Extract<CaseDetail, { kind: "DISPUTE" }>;
export function DisputePage() {
  const id = useParam("id") ?? "", detail = useCase(id), show = useShow(), d = detail.data;
  const gone = !id || d?.kind === "REFUND" || (detail.error instanceof ApiError && [400, 404].includes(detail.error.status));
  if (gone) return <Ready what="this dispute" area="PAYMENTS"><Page back={back} title="Dispute"><Empty mood="lost" title="We can’t find that dispute" actions={<Btn to="/payments/disputes">See all disputes</Btn>}>Check the link in your email, or open it from the list.</Empty></Page></Ready>;
  return <Ready what="this dispute" area="PAYMENTS"><Loaded query={detail} what="this dispute">{(x) => <OneDispute key={x.id} d={x as Dispute} as={show && show in SAY ? (show as State) : undefined} />}</Loaded></Ready>;
}

/** "3 days left", "5 hours left". The closer it is, the finer it gets. */
const left = (iso: string, now: number) => {
  const minutes = Math.floor((new Date(iso).getTime() - now) / 6e4);
  return minutes >= 2880 ? `${Math.floor(minutes / 1440)} days left` : minutes >= 120 ? `${Math.floor(minutes / 60)} hours left` : minutes > 0 ? `${plural(minutes, "minute")} left` : "Time’s up";
};
const PROOF = [{ id: "photos", name: "Photos of the room or item", note: "Taken around the date of the booking" }, { id: "messages", name: "Messages with the guest", note: "We already have the ones sent on BRDRS" }, { id: "terms", name: "What they agreed to", note: "House rules, or your cancellation policy" }, { id: "visit", name: "Proof they came", note: "A sign-in sheet or a key card log" }];
function OneDispute({ d, as }: { d: Dispute; as?: State }) {
  const { vendor } = useMe(), [now] = useState(() => Date.now()), more = useSaving(), by = d.dispute.respondBy;
  const can = useCan()("PAYMENTS", "FULL"), act = useCaseAction(d.id), state = as ?? stateOf(d), money = formatMoney(d.amount, d.currency), first = firstName(d.guestName);
  const [text, setText] = useState(""), [files, setFiles] = useState<Record<string, File>>({}), [tried, setTried] = useState(false), [give, setGive] = useState(false), [sending, setSending] = useState(false), [failed, setFailed] = useState("");
  const short = text.trim().length < 30, late = state === "answer" && !d.dispute.canRespond, what = d.booking.what ?? `Booking ${d.booking.reference}`, picked = Object.keys(files).length;
  const end = { answer: null, review: null, won: { tone: "good" as const, title: "Settled in your favour", text: `${money} is yours to keep. If it was on hold, it goes out with your next payout.` }, lost: { tone: "info" as const, title: "Settled for the guest", text: `${money} was returned to ${first}. The reason is in the email we sent you.` }, accepted: { tone: "info" as const, title: "You refunded this booking", text: `${money} is on its way back to ${first}.` } }[state];
  const send = async () => {
    if (short) return setTried(true);
    if (tooSoon()) return;
    setFailed("");
    setSending(true);
    let evidence;
    try { evidence = await Promise.all(Object.values(files).map(proof)); }
    catch (error) { setSending(false); return setFailed(error instanceof UploadError ? error.message : "A file didn’t upload. Try again."); }
    setSending(false);
    act.mutate({ action: "response", body: { response: text.trim(), evidence } }, { onSuccess: () => { toast("Your side has been sent"); scrollTo({ top: 0 }); } });
  };
  return (
    <Page back={back} title={`${d.guestName} ${end ? "disputed" : "is disputing"} ${money}`} intro={`${what}. Booking ${d.booking.reference}, ${longDay(d.booking.date)}.`} actions={LIVE && late ? LATE : <Status tone={SAY[state].tone}>{SAY[state].name}</Status>}>
      <Split aside={
        <>
          <Group title="Where it’s got to"><Timeline items={[{ title: d.openedAt ? `Opened ${longDay(d.openedAt)}` : "Opened", state: "done" }, { title: "Your side", note: state === "answer" ? (by ? (LIVE ? (late ? `The time ran out on ${at(by, vendor.timezone)}` : `Send it by ${at(by, vendor.timezone)}. ${left(by, now)}.`) : `Send it by ${longDay(by)}`) : "Send it as soon as you can") : state === "accepted" ? "You chose to refund" : "Sent", state: state === "answer" ? "now" : "done" }, ...(state === "accepted" ? [] : [{ title: LIVE ? "We decide" : "The guest’s bank decides", note: end ? undefined : LIVE ? "Somebody at BRDRS reads both sides." : "It can take a while, and we can’t speed it up.", state: state === "review" ? ("now" as const) : state === "answer" ? undefined : ("done" as const) }]), { title: "Settled", state: end ? ("done" as const) : undefined }]} /></Group>
          <Group title="The booking" action={<Btn small kind="soft" to={`/bookings/details?id=${d.booking.id}`}>Open booking</Btn>}><Lines rows={[{ label: "Booked", value: what }, { label: "Guest paid", value: formatMoney(d.transaction.gross, d.currency) }]} total={{ label: d.dispute.heldAmount && !end ? "Kept to one side" : "Disputed", value: formatMoney(d.dispute.heldAmount && !end ? d.dispute.heldAmount : d.amount, d.currency) }} />{d.dispute.heldAmount > 0 && !end && <p className="k-soft mt-3 text-sm">That’s your share, after the fee.</p>}</Group>
        </>
      }>
        {end && <Notice tone={end.tone} title={end.title}>{end.text}</Notice>}
        <Group title={d.reason} note={d.customerNote ? `What ${first} told ${LIVE ? "us" : "their bank"}` : undefined}>{d.customerNote && <blockquote className="sell-quote">{d.customerNote}</blockquote>}</Group>
        {state === "review" && <Notice tone="warn" title="We’ve sent your side">There’s nothing more to do. We’ll email you as soon as there’s a decision.</Notice>}
        {d.dispute.response && <Group title="What you said"><p className="leading-relaxed">{d.dispute.response}</p>{!LIVE && d.dispute.evidence.length > 0 && <p className="k-soft mt-3">{plural(d.dispute.evidence.length, "file")} sent: {d.dispute.evidence.map((e) => e.name).join(", ")}</p>}</Group>}
        {LIVE && (d.dispute.evidence.length > 0 || (state === "review" && can)) && <Group title="Proof you’ve sent" note={state === "review" && can ? "You can add to it until we decide." : undefined}>
          {d.dispute.evidence.length > 0 && <ul className="sell-docs">{d.dispute.evidence.map((e, i) => <li key={i} className="sell-doc"><FileCheck2 aria-hidden className="size-6 flex-none text-(--good)" /><div><b>{e.name}</b>{!e.url && <small>We can’t open this one right now</small>}</div>{e.url && <Btn small kind="ghost" href={e.url}>Open<span className="sr-only"> {e.name}</span></Btn>}</li>)}</ul>}
          {state === "review" && can && d.dispute.evidence.length < 20 && <div className="k-acts mt-4"><label className="k-btn sm soft" aria-disabled={more.busy}>{more.busy ? "Uploading…" : "Add a file"}<input type="file" className="sr-only" accept="image/*,.pdf" disabled={more.busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) more.run(async () => act.mutateAsync({ action: "evidence", body: { evidence: [await proof(f)] } }), "File added"); }} /></label></div>}
          <FormAlert message={more.error} />
        </Group>}
        {late && <Notice tone="warn" title="The time to answer has passed">The decision now rests on what {first} said. We’ll email you when it’s settled.</Notice>}
        {LIVE && late && can && <Failed error={act.error} fallback="We couldn’t send this refund. Try again." />}
        {LIVE && late && can && <div className="k-acts"><Btn kind="soft" onClick={() => setGive(true)}>Refund them instead</Btn></div>}
        {state === "answer" && !late && !can && <ViewOnlyNote area="PAYMENTS" min="FULL" />}
        {state === "answer" && !late && can && <>
          <Group title="Your side of it" note="Stick to facts and dates. Someone who has never seen your place will read this."><TextArea label="What happened" value={text} maxLength={LIVE ? 3000 : 4000} onChange={(e) => setText(e.target.value)} error={tried && short ? "Write a little more: what they booked, what they got and what you did about it." : undefined} /></Group>
          <Group title="Proof" note={picked ? `${plural(picked, "file")} added` : "Photos and paperwork matter more than words."}>
            <ul className="sell-docs">{PROOF.map((p) => <li key={p.id} className="sell-doc">{files[p.id] && <FileCheck2 aria-hidden className="size-6 flex-none text-(--good)" />}<div><b>{p.name}</b><small>{files[p.id]?.name ?? p.note}</small></div><label className={`k-btn sm ${files[p.id] ? "soft" : "ghost"}`}>{files[p.id] ? "Replace" : "Add"}<input type="file" className="sr-only" accept="image/*,.pdf" aria-label={`${files[p.id] ? "Replace" : "Add"} ${p.name.toLowerCase()}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setFiles({ ...files, [p.id]: f }); }} /></label>{files[p.id] && <button type="button" className="sell-icon" aria-label={`Remove ${files[p.id].name}`} onClick={() => setFiles(Object.fromEntries(Object.entries(files).filter(([k]) => k !== p.id)))}><X aria-hidden /></button>}</li>)}</ul>
          </Group>
          {failed && <Notice tone="bad" alert title={failed} />}
          <Failed error={act.error} fallback="We couldn’t send that. Try again." />
          <div className="k-acts"><Btn busy={sending || act.isPending} onClick={send}>{sending ? "Uploading your files…" : "Send my side"}</Btn><Btn kind="soft" onClick={() => setGive(true)}>Refund them instead</Btn></div>
        </>}
      </Split>
      <Confirm open={give} onClose={() => setGive(false)} danger title={`Refund ${first}?`} action={`Refund ${money}`} busy={act.isPending} onConfirm={() => !tooSoon() && act.mutate({ action: "accept-dispute" }, { onSuccess: () => { toast("Refund started"); scrollTo({ top: 0 }); }, onSettled: () => setGive(false) })}>The dispute closes and the full amount goes back to {first}. You can’t undo this.</Confirm>
    </Page>
  );
}

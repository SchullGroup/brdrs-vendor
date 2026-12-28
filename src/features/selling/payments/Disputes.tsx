"use client";
import { useState } from "react";
import { Check, FileCheck2 } from "lucide-react";
import { Btn, Empty, Lines, Notice, Page, Pills, RowLink, Status, TextArea, Timeline } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { day, longDay, money, plural, useParam, useShow } from "../lib";
import { Confirm, Group, Ready, Split } from "../ui";
import { setDispute, useDisputes, type Dispute } from "./data";

const SAY: Record<Dispute["state"], { name: string; tone: "good" | "warn" | "bad" | "info" | "plain" }> = { answer: { name: "Needs your answer", tone: "bad" }, review: { name: "Being looked at", tone: "warn" }, won: { name: "Settled for you", tone: "good" }, lost: { name: "Settled for the guest", tone: "plain" }, accepted: { name: "You refunded it", tone: "plain" } };

export function DisputesPage() {
  const show = useShow(), all = useDisputes(), list = show === "empty" ? [] : all, [which, setWhich] = useState<"open" | "closed">("open");
  const open = list.filter((d) => d.state === "answer" || d.state === "review"), closed = list.filter((d) => !open.includes(d)), rows = which === "open" ? open : closed, first = open.find((d) => d.state === "answer");
  return (
    // TODO(copy): what happens when a vendor doesn't answer, and how long a bank takes.
    <Ready what="disputes" area="PAYMENTS">
      <Page title="Disputes" intro="When a guest questions a payment, we keep that money to one side until it’s settled.">
        {first && <Notice tone="warn" title={`Answer by ${longDay(first.due)}`} actions={<Btn small kind="white" to={`/payments/dispute?id=${first.id}`}>Answer now</Btn>}>{first.guest} is disputing {money(first.amount)}. Without your side of it, the decision rests on what they said.</Notice>}
        {list.length ? <>
          <Pills label="Show" value={which} onPick={setWhich} items={[{ id: "open", name: `Open ${open.length}` }, { id: "closed", name: `Settled ${closed.length}` }]} />
          {rows.length ? <div className="k-card flush">{rows.map((d) => <RowLink key={d.id} to={`/payments/dispute?id=${d.id}`} title={`${d.guest}, ${money(d.amount)}`} note={`${d.reason}. Opened ${day(d.opened)}`} end={<Status tone={SAY[d.state].tone}>{SAY[d.state].name}</Status>} />)}</div> : <p className="k-soft">Nothing here.</p>}
        </> : <Notice tone="good" title="You have no disputes" actions={<Btn small kind="white" to="/payments/earnings">See your earnings</Btn>}>Clear photos, honest descriptions and quick replies keep it that way.</Notice>}
      </Page>
    </Ready>
  );
}

const PROOF = [{ id: "photos", name: "Photos of the room or item", note: "Taken around the date of the booking" }, { id: "messages", name: "Messages with the guest", note: "We already have the ones sent on BRDRS" }, { id: "terms", name: "What they agreed to", note: "House rules, or your cancellation policy" }, { id: "visit", name: "Proof they came", note: "A sign-in sheet or a key card log" }];
export function DisputePage() {
  const id = useParam("id") ?? "DS-0031", d = useDisputes().find((x) => x.id === id), show = useShow();
  return <Ready what="this dispute" area="PAYMENTS">{d ? <OneDispute key={d.id} d={show && show in SAY ? { ...d, state: show as Dispute["state"] } : d} /> : <Page back={{ to: "/payments/disputes", label: "Disputes" }} title="Dispute"><Empty mood="lost" title="We can’t find that dispute" actions={<Btn to="/payments/disputes">See all disputes</Btn>}>Check the link in your email, or open it from the list.</Empty></Page>}</Ready>;
}
function OneDispute({ d }: { d: Dispute }) {
  const [text, setText] = useState(""), [files, setFiles] = useState<Record<string, string>>({}), [tried, setTried] = useState(false), [give, setGive] = useState(false);
  const short = text.trim().length < 30, first = d.guest.split(" ")[0];
  const end = { answer: null, review: null, won: { tone: "good" as const, title: "Settled in your favour", text: `${money(d.amount)} goes out with your next payout.` }, lost: { tone: "info" as const, title: "Settled for the guest", text: `${money(d.amount)} was returned to ${first}. The reason is in the email we sent you.` }, accepted: { tone: "info" as const, title: "You refunded this booking", text: `${money(d.amount)} is on its way back to ${first}.` } }[d.state];
  return (
    <Page back={{ to: "/payments/disputes", label: "Disputes" }} title={`${d.guest} ${end ? "disputed" : "is disputing"} ${money(d.amount)}`} intro={`${d.what}. Booking ${d.ref}.`} actions={<Status tone={SAY[d.state].tone}>{SAY[d.state].name}</Status>}>
      <Split aside={
        <>
          <Group title="Where it’s got to"><Timeline items={[{ title: `Opened ${longDay(d.opened)}`, state: "done" }, { title: "Your side", note: d.state === "answer" ? `Send it by ${longDay(d.due)}` : d.state === "accepted" ? "You chose to refund" : "Sent", state: d.state === "answer" ? "now" : "done" }, ...(d.state === "accepted" ? [] : [{ title: "The guest’s bank decides", note: end ? undefined : "It can take a while, and we can’t speed it up.", state: d.state === "review" ? ("now" as const) : d.state === "answer" ? undefined : ("done" as const) }]), { title: "Settled", state: end ? ("done" as const) : undefined }]} /></Group>
          <Group title="The booking"><Lines rows={[{ label: "Booked", value: d.what }, { label: "Number", value: d.ref }]} total={{ label: end ? "Amount" : "Kept to one side", value: money(d.amount) }} /></Group>
        </>
      }>
        {end && <Notice tone={end.tone} title={end.title}>{end.text}</Notice>}
        <Group title={d.reason} note={`What ${first} told their bank`}><blockquote className="sell-quote">{d.words}</blockquote></Group>
        {d.state === "review" && <Notice tone="warn" title="We’ve sent your side">There’s nothing more to do. We’ll email you as soon as there’s a decision.</Notice>}
        {d.state === "answer" && <>
          <Group title="Your side of it" note="Stick to facts and dates. Someone who has never seen your place will read this."><TextArea label="What happened" value={text} onChange={(e) => setText(e.target.value)} error={tried && short ? "Write a little more: what they booked, what they got and what you did about it." : undefined} /></Group>
          <Group title="Proof" note={files.photos || Object.keys(files).length ? `${plural(Object.keys(files).length, "file")} added` : "Photos and paperwork matter more than words."}>
            <ul className="sell-docs">{PROOF.map((p) => <li key={p.id} className="sell-doc">{files[p.id] && <FileCheck2 aria-hidden className="size-6 flex-none text-(--good)" />}<div><b>{p.name}</b><small>{files[p.id] ?? p.note}</small></div><label className={`k-btn sm ${files[p.id] ? "soft" : "ghost"}`}>{files[p.id] ? <><Check aria-hidden className="size-4" />Added</> : "Add"}<input type="file" className="sr-only" accept="image/*,.pdf" aria-label={`Add ${p.name.toLowerCase()}`} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles({ ...files, [p.id]: f.name }); }} /></label></li>)}</ul>
          </Group>
          <div className="k-acts"><Btn onClick={() => { if (short) return setTried(true); setDispute(d.id, "review"); toast("Your side has been sent"); scrollTo({ top: 0 }); }}>Send my side</Btn><Btn kind="soft" onClick={() => setGive(true)}>Refund them instead</Btn></div>
        </>}
      </Split>
      <Confirm open={give} onClose={() => setGive(false)} danger title={`Refund ${first}?`} action={`Refund ${money(d.amount)}`} onConfirm={() => { setDispute(d.id, "accepted"); setGive(false); toast("Refund started"); }}>The dispute closes and the full amount goes back to {first}. You can’t undo this.</Confirm>
    </Page>
  );
}

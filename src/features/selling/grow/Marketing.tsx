"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Btn, Drop, Empty, Field, FormAlert, Lines, Notice, Page, PickOne, RowLink, Select, Status, TextArea, Timeline } from "@/kit/kit";
import { useListingRows } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { tap, useSaving } from "@/lib/saving";
import { titleOf, useListings } from "../listings/store";
import { addDays, dates, day, longDay, TODAY, useParam, useShow } from "../lib";
import { Confirm, Group, Ready, Split } from "../ui";
import { useAsks, useAskVerbs, WHERE, type Ask, type AskState } from "./store";

const SAY: Record<AskState, { name: string; tone: "good" | "warn" | "info" | "plain" }> = { sent: { name: "Sent", tone: "warn" }, approved: { name: "Approved", tone: "good" }, declined: { name: "Not this time", tone: "plain" }, scheduled: { name: "Scheduled", tone: "info" }, withdrawn: { name: "Taken back", tone: "plain" } };
export function MarketingPage() {
  const show = useShow(), { asks: all, query } = useAsks(), list = show === "empty" ? [] : all;
  return (
    <Ready what="your requests" area="LISTING" level="EDIT" query={query}>
      <Page title="Ask BRDRS to feature you" intro="Got a story, a new dish or a first night worth telling people about? We pick the ones our travellers will love." actions={list.length > 0 && <Btn to="/grow/marketing/new">New request</Btn>}>
        {!list.length ? <Empty mood="hello" title="Tell us your story" actions={<Btn to="/grow/marketing/new">New request</Btn>}>Our editors look for people and places, not adverts. What would you tell a friend about?</Empty>
          : <div className="k-card flush">{list.map((a) => <RowLink key={a.id} to={`/grow/marketing/request?id=${a.id}`} title={a.title} note={`${WHERE[a.where].name}. ${a.goes ? `Goes out ${day(a.goes)}` : `Sent ${day(a.sent)}`}`} end={<Status tone={SAY[a.state].tone}>{SAY[a.state].name}</Status>} />)}</div>}
      </Page>
    </Ready>
  );
}

export function NewMarketingPage() {
  const router = useRouter(), [leaving, go] = useTransition(), listings = useListings(), rows = useListingRows(), { add } = useAskVerbs(), { busy, error, run } = useSaving(), [where, setWhere] = useState<Ask["where"] | null>(null), [title, setTitle] = useState(""), [words, setWords] = useState(""), [picked, setListing] = useState<string | null>(null), listing = picked ?? listings[0]?.id ?? "", [from, setFrom] = useState(addDays(TODAY, 21)), [to, setTo] = useState(addDays(TODAY, 42)), [files, setFiles] = useState<File[]>([]), [tried, setTried] = useState(false);
  const bad = to < from, short = words.trim().length < 20, soon = from < addDays(TODAY, 14);
  const many = LIVE && files.length > 6;
  const send = async () => {
    if (!where || !title.trim() || short || bad || many) return setTried(true);
    let id = "";
    if (!(await run(async () => { id = await add({ where, title: title.trim(), words: words.trim(), listing, from, to }, files); }, "Request sent"))) return;
    setTitle(""); setWords(""); setFiles([]); setTried(false);
    go(() => router.push(`/grow/marketing/request?id=${id}`));
  };
  return (
    <Ready what="your requests" area="LISTING" level="EDIT" query={rows}>
      <Page narrow back={{ to: "/grow/marketing", label: "Requests" }} title="New request">
        <PickOne label="Where you’d like to be" value={where} onPick={setWhere} items={(Object.keys(WHERE) as Ask["where"][]).map((w) => ({ id: w, title: WHERE[w].name, note: WHERE[w].note }))} />
        {tried && !where && <Notice tone="bad" alert title="Pick where you’d like to be featured" />}
        <div className="k-form">
          <Field label="The story in one line" placeholder="Our chef takes you round her three favourite suya spots" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} error={tried && !title.trim() ? "Give it a headline." : undefined} />
          <TextArea label="Tell us more" hint="Who’s in it, why now, and what people would see or taste." maxLength={3000} value={words} onChange={(e) => setWords(e.target.value)} error={tried && short ? "A sentence or two helps our editors decide." : undefined} />
          <Select label="Which listing" value={listing} onChange={(e) => setListing(e.target.value)}>{listings.map((l) => <option key={l.id} value={l.id}>{titleOf(l)}</option>)}{LIVE && <option value="">None of them</option>}</Select>
          <div className="k-two items-start"><Field label="Best from" type="date" min={TODAY} value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Best until" type="date" min={from} value={to} error={bad ? "Pick a later date." : undefined} onChange={(e) => setTo(e.target.value)} /></div>
          {soon && <Notice tone="warn" title="That’s soon">Emails and stories are planned a few weeks ahead. Later dates have a better chance.</Notice>}
          <Drop multiple label="Add photos or video" hint="Only things you made or have permission to share." accept="image/*,video/*" onFiles={setFiles} />
          {many && <Notice tone="bad" alert title="Send up to six files" />}
          <FormAlert message={error} />
        </div>
        <div className="k-acts"><Btn busy={busy || leaving} onClick={() => void send()}>Send request</Btn><Btn kind="soft" to="/grow/marketing">Cancel</Btn></div>
      </Page>
    </Ready>
  );
}

export function MarketingRequestPage() {
  const id = useParam("id"), { asks, query } = useAsks(), { withdraw } = useAskVerbs(), rows = useListingRows(), listings = useListings(), a = asks.find((x) => x.id === id), [taking, setTaking] = useState(false), [busy, setBusy] = useState(false);
  if (!a) return <Ready what="this request" area="LISTING" level="EDIT" query={query}><Page back={{ to: "/grow/marketing", label: "Requests" }} title="Request"><Empty mood="lost" title="We can’t find that request" actions={<Btn to="/grow/marketing">See all requests</Btn>}>It may have been sent from another of your businesses.</Empty></Page></Ready>;
  const takeBack = async () => { setBusy(true); await tap(() => withdraw(a.id), "Request taken back"); setTaking(false); setBusy(false); };
  const l = listings.find((x) => x.id === a.listing), yes = a.state === "approved" || a.state === "scheduled";
  return (
    <Ready what="this request" area="LISTING" level="EDIT" query={rows}>
      <Page back={{ to: "/grow/marketing", label: "Requests" }} title={a.title} intro={`${WHERE[a.where].name}${a.listing || !LIVE ? `, for ${l ? titleOf(l) : "a listing you removed"}` : ""}.`} actions={<Status tone={SAY[a.state].tone}>{SAY[a.state].name}</Status>}>
        <Split aside={
          <Group title="Where it’s got to"><Timeline items={[{ title: "Sent", note: longDay(a.sent), state: "done" }, ...(a.state === "withdrawn" ? [{ title: "You took it back", state: "done" as const }] : a.state === "declined" ? [{ title: "Not this time", note: "Read why, then try again.", state: "done" as const }] : [{ title: "Editors decide", note: yes ? "They said yes" : "We’ll email you and tell you here.", state: yes ? ("done" as const) : ("now" as const) }, { title: "Date picked", note: a.goes ? longDay(a.goes) : undefined, state: a.goes ? ("done" as const) : a.state === "approved" ? ("now" as const) : undefined }, { title: "Published", state: a.goes ? ("now" as const) : undefined }])]} /></Group>
        }>
          {a.answer && <Group title="What our editors said"><blockquote className="sell-quote">{a.answer}</blockquote></Group>}
          {a.state === "scheduled" && a.goes && <Notice tone="good" title={`It goes out on ${longDay(a.goes)}`}>Make sure your prices and opening times are right before then.</Notice>}
          <Group title="What you sent"><p className="mb-5 leading-relaxed">{a.words}</p><Lines rows={[{ label: "Best dates", value: a.from && a.to ? dates(a.from, a.to) : "Any" }, { label: "Files", value: !a.files.length ? "None" : a.links ? a.files.map((f, i) => <span key={i} className="block">{a.links![i] ? <a href={a.links![i]!} target="_blank" rel="noreferrer" className="underline">{f}</a> : f}</span>) : a.files.join(", ") }]} /></Group>
          <div className="k-acts">{a.state === "declined" ? <><Btn to="/grow/marketing/new">Try another idea</Btn><Btn kind="soft" to="/grow/promotions/new">Create promotion</Btn></> : a.state === "withdrawn" ? <Btn to="/grow/marketing/new">New request</Btn> : <><Btn kind="soft" to="/help/contact?topic=marketing">Change something</Btn>{LIVE && a.state !== "scheduled" && <Btn kind="ghost" onClick={() => setTaking(true)}>Take it back</Btn>}</>}</div>
        </Split>
        <Confirm open={taking} onClose={() => setTaking(false)} danger title="Take this request back?" action="Take it back" busy={busy} onConfirm={() => void takeBack()}>Our editors stop looking at it. You can send a new one at any time.</Confirm>
      </Page>
    </Ready>
  );
}

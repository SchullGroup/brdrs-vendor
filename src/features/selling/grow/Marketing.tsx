"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, Drop, Empty, Field, Lines, Notice, Page, PickOne, RowLink, Select, Status, TextArea, Timeline } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { titleOf, useListings } from "../listings/store";
import { addDays, dates, day, longDay, TODAY, uid, useParam, useShow } from "../lib";
import { Group, Ready, Split } from "../ui";
import { addAsk, useGrow, WHERE, type Ask, type AskState } from "./store";

const SAY: Record<AskState, { name: string; tone: "good" | "warn" | "info" | "plain" }> = { sent: { name: "Sent", tone: "warn" }, approved: { name: "Approved", tone: "good" }, declined: { name: "Not this time", tone: "plain" }, scheduled: { name: "Scheduled", tone: "info" } };
export function MarketingPage() {
  const show = useShow(), all = useGrow((s) => s.asks), list = show === "empty" ? [] : all;
  return (
    <Ready what="your requests" area="LISTING" level="EDIT">
      <Page title="Ask BRDRS to feature you" intro="Got a story, a new dish or a first night worth telling people about? We pick the ones our travellers will love." actions={list.length > 0 && <Btn to="/grow/marketing/new">New request</Btn>}>
        {!list.length ? <Empty mood="hello" title="Tell us your story" actions={<Btn to="/grow/marketing/new">New request</Btn>}>Our editors look for people and places, not adverts. What would you tell a friend about?</Empty>
          : <div className="k-card flush">{list.map((a) => <RowLink key={a.id} to={`/grow/marketing/request?id=${a.id}`} title={a.title} note={`${WHERE[a.where].name}. ${a.goes ? `Goes out ${day(a.goes)}` : `Sent ${day(a.sent)}`}`} end={<Status tone={SAY[a.state].tone}>{SAY[a.state].name}</Status>} />)}</div>}
      </Page>
    </Ready>
  );
}

export function NewMarketingPage() {
  const vendor = useMe().vendor.id, router = useRouter(), listings = useListings(), [where, setWhere] = useState<Ask["where"] | null>(null), [title, setTitle] = useState(""), [words, setWords] = useState(""), [listing, setListing] = useState(listings[0]?.id ?? ""), [from, setFrom] = useState(addDays(TODAY, 21)), [to, setTo] = useState(addDays(TODAY, 42)), [files, setFiles] = useState<string[]>([]), [tried, setTried] = useState(false);
  const bad = to < from, short = words.trim().length < 20, soon = from < addDays(TODAY, 14);
  const send = () => { if (!where || !title.trim() || short || bad) return setTried(true); const id = `MR-${uid().slice(0, 3).toUpperCase()}`; addAsk({ id, vendor, where, title: title.trim(), words: words.trim(), listing, from, to, files, state: "sent", sent: TODAY }); setTitle(""); setWords(""); setFiles([]); setTried(false); toast("Request sent"); router.push(`/grow/marketing/request?id=${id}`); };
  return (
    <Ready what="your requests" area="LISTING" level="EDIT">
      <Page narrow back={{ to: "/grow/marketing", label: "Requests" }} title="New request">
        <PickOne label="Where you’d like to be" value={where} onPick={setWhere} items={(Object.keys(WHERE) as Ask["where"][]).map((w) => ({ id: w, title: WHERE[w].name, note: WHERE[w].note }))} />
        {tried && !where && <Notice tone="bad" alert title="Pick where you’d like to be featured" />}
        <div className="k-form">
          <Field label="The story in one line" placeholder="Our chef takes you round her three favourite suya spots" value={title} onChange={(e) => setTitle(e.target.value)} error={tried && !title.trim() ? "Give it a headline." : undefined} />
          <TextArea label="Tell us more" hint="Who’s in it, why now, and what people would see or taste." value={words} onChange={(e) => setWords(e.target.value)} error={tried && short ? "A sentence or two helps our editors decide." : undefined} />
          <Select label="Which listing" value={listing} onChange={(e) => setListing(e.target.value)}>{listings.map((l) => <option key={l.id} value={l.id}>{titleOf(l)}</option>)}</Select>
          <div className="k-two items-start"><Field label="Best from" type="date" min={TODAY} value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Best until" type="date" min={from} value={to} error={bad ? "Pick a later date." : undefined} onChange={(e) => setTo(e.target.value)} /></div>
          {soon && <Notice tone="warn" title="That’s soon">Emails and stories are planned a few weeks ahead. Later dates have a better chance.</Notice>}
          <Drop multiple label="Add photos or video" hint="Only things you made or have permission to share." accept="image/*,video/*" onFiles={(f) => setFiles(f.map((x) => x.name))} />
        </div>
        <div className="k-acts"><Btn onClick={send}>Send request</Btn><Btn kind="soft" to="/grow/marketing">Cancel</Btn></div>
      </Page>
    </Ready>
  );
}

export function MarketingRequestPage() {
  const id = useParam("id"), asks = useGrow((s) => s.asks), listings = useListings(), a = asks.find((x) => x.id === id);
  if (!a) return <Page back={{ to: "/grow/marketing", label: "Requests" }} title="Request"><Empty mood="lost" title="We can’t find that request" actions={<Btn to="/grow/marketing">See all requests</Btn>}>It may have been sent from another of your businesses.</Empty></Page>;
  const l = listings.find((x) => x.id === a.listing), yes = a.state === "approved" || a.state === "scheduled";
  return (
    <Ready what="this request" area="LISTING" level="EDIT">
      <Page back={{ to: "/grow/marketing", label: "Requests" }} title={a.title} intro={`${WHERE[a.where].name}, for ${l ? titleOf(l) : "a listing you removed"}.`} actions={<Status tone={SAY[a.state].tone}>{SAY[a.state].name}</Status>}>
        <Split aside={
          <Group title="Where it’s got to"><Timeline items={[{ title: "Sent", note: longDay(a.sent), state: "done" }, ...(a.state === "declined" ? [{ title: "Not this time", note: "Read why, then try again.", state: "done" as const }] : [{ title: "Editors decide", note: yes ? "They said yes" : "We’ll email you and tell you here.", state: yes ? ("done" as const) : ("now" as const) }, { title: "Date picked", note: a.goes ? longDay(a.goes) : undefined, state: a.goes ? ("done" as const) : a.state === "approved" ? ("now" as const) : undefined }, { title: "Published", state: a.goes ? ("now" as const) : undefined }])]} /></Group>
        }>
          {a.answer && <Group title="What our editors said"><blockquote className="sell-quote">{a.answer}</blockquote></Group>}
          {a.state === "scheduled" && a.goes && <Notice tone="good" title={`It goes out on ${longDay(a.goes)}`}>Make sure your prices and opening times are right before then.</Notice>}
          <Group title="What you sent"><p className="mb-5 leading-relaxed">{a.words}</p><Lines rows={[{ label: "Best dates", value: dates(a.from, a.to) }, { label: "Files", value: a.files.length ? a.files.join(", ") : "None" }]} /></Group>
          <div className="k-acts">{a.state === "declined" ? <><Btn to="/grow/marketing/new">Try another idea</Btn><Btn kind="soft" to="/grow/promotions/new">Create promotion</Btn></> : <Btn kind="soft" to="/help/contact?topic=marketing">Change something</Btn>}</div>
        </Split>
      </Page>
    </Ready>
  );
}

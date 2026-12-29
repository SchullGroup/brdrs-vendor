"use client";
import { useState } from "react";
import { Btn, Drop, Notice, Outcome, Page, PickOne, TextArea, Toggle } from "@/kit/kit";
import { useMe } from "@/lib/api/me";
import { longDay, plural, TODAY, useShow } from "../lib";
import { CopyBox, Group, Ready, Split } from "../ui";
import { addAsked, useAsked } from "./store";

const EMAIL = /[^\s,;<>"']+@[^\s,;<>"']+\.[a-z]{2,}/gi;
/* TODO(copy): legal to approve the consent wording for each country before launch. */
const CONSENT = "These people were my guests, and they agreed that I can email them. BRDRS can use their addresses once, to ask for this review, and not for anything else.";

/** Ask people who have already visited. */
export function AskPage() {
  const show = useShow(), { vendor } = useMe(), asked = useAsked().filter((a) => a.vendor === vendor.id);
  const [way, setWay] = useState<"link" | "email">(show === "email" || show === "bad" ? "email" : "link"), [text, setText] = useState(show === "bad" ? "ada@example.com\nnot an email\nbola@example.com, ada@example.com" : ""), [file, setFile] = useState(""), [ok, setOk] = useState(false), [note, setNote] = useState(`Thank you for visiting ${vendor.name}. Would you tell other travellers how it was? It takes about a minute.`), [tried, setTried] = useState(false), [done, setDone] = useState<number | null>(show === "sent" ? 24 : null);
  const found = [...new Set((text.match(EMAIL) ?? []).map((e) => e.toLowerCase()))], repeats = (text.match(EMAIL) ?? []).length - found.length, odd = text.split(/[\n,;]+/).map((l) => l.trim()).filter((l) => l && !/@.+\./.test(l));
  // TODO(backend): a private link per business, so reviews come back to the right place.
  const link = `https://example.com/review/${vendor.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const read = async (files: File[]) => { const f = files[0]; if (!f) return; setFile(f.name); setText((await f.text()).slice(0, 200_000)); };
  if (done !== null) return <Ready what="review requests" area="BOOKINGS" level="EDIT"><Outcome mood="happy" title={`We’ve asked ${plural(done, "guest")}`} actions={<><Btn to="/reputation">Back to reviews</Btn><Btn kind="soft" onClick={() => { setDone(null); setText(""); setFile(""); setOk(false); setTried(false); }}>Ask more people</Btn></>}>Each person gets one email. We won’t remind them or add them to any list, and we delete the addresses afterwards.</Outcome></Ready>;
  return (
    <Ready what="review requests" area="BOOKINGS" level="EDIT">
      <Page title="Ask past guests" intro="Reviews from people who came before you joined BRDRS count too. We mark them as guests you invited.">
        <Split aside={<><Group title="What works"><ul className="sell-tips"><li>Ask within a week, while they still remember the small things.</li><li>Ask everyone, not only the ones who loved it.</li><li>Never offer money, a discount or a gift for a review. We take those down.</li></ul></Group>{asked.length > 0 && <Group title="Asked before"><ul className="k-soft grid gap-2">{asked.map((a) => <li key={a.on + a.people}>{plural(a.people, "guest")} by {a.how.toLowerCase()}, {longDay(a.on)}</li>)}</ul></Group>}</>}>
          <PickOne cols label="How to ask" value={way} onPick={setWay} items={[{ id: "link", title: "Share a link", note: "Send it yourself, however you like" }, { id: "email", title: "Upload emails", note: "We send one email to each guest" }]} />
          {way === "link" ? <>
            <CopyBox label="Your review link" text={link} />
            <CopyBox label="A message to go with it" text={`Hi, thank you for visiting ${vendor.name}. Would you leave us a short review? ${link}`} />
            <p className="k-soft">Anyone with the link can write a review, so send it only to people who really came.</p>
          </> : <>
            <Drop label={file || "Add a file of email addresses"} hint="CSV or plain text. We only read the email addresses." accept=".csv,.txt,text/csv,text/plain" onFiles={read} />
            <TextArea label="Or paste them here" placeholder="One on each line, or with commas" value={text} onChange={(e) => { setText(e.target.value); setFile(""); }} error={tried && !found.length ? "Add at least one email address." : undefined} />
            {text.trim() && <Notice tone={odd.length ? "warn" : "good"} title={`${plural(found.length, "email address", "email addresses")} found`}>{[repeats > 0 && `${plural(repeats, "repeat")} removed.`, odd.length > 0 && !file && `We’ll skip ${odd.slice(0, 2).map((o) => `“${o.slice(0, 40)}”`).join(" and ")}${odd.length > 2 ? ` and ${odd.length - 2} more` : ""}.`].filter(Boolean).join(" ") || "Everything looks right."}</Notice>}
            <TextArea label="Your message" value={note} onChange={(e) => setNote(e.target.value)} />
            <Toggle title="I have permission to contact these guests" note={CONSENT} on={ok} onChange={setOk} />
            {tried && !ok && <Notice tone="bad" alert title="Confirm you have permission">We can’t email people who haven’t agreed to hear from you.</Notice>}
            <div className="k-acts"><Btn onClick={() => { if (!found.length || !ok) return setTried(true); addAsked(vendor.id, found.length, TODAY); setDone(found.length); }}>{found.length ? `Ask ${plural(found.length, "guest")}` : "Ask guests"}</Btn></div>
          </>}
        </Split>
      </Page>
    </Ready>
  );
}

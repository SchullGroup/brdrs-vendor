"use client";
import { useEffect, useRef, useState } from "react";
import { Mail, MessageCircle, Phone, SendHorizontal } from "lucide-react";
import { PrivateFiles, usePrivateFiles } from "@/components/settings/private-files";
import { Btn, Drop, Field, FormAlert, Lines, Outcome, Page, PickOne, Select, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { useMe } from "@/lib/api/me";
import { useCreateSupportRequest, useSupportOverview, type SupportTopic } from "@/lib/api/settings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { copy, firstName, useParam, useShow } from "../lib";
import { toast } from "@/kit/toast";
import { Group, Ready, Split } from "../ui";
import { ARTICLES, CONTACT } from "./data";

type Way = "chat" | "write" | "call";
const TOPICS = { bookings: "Bookings and guests", payout: "Getting paid", listing: "My listings", marketing: "A marketing request", account: "My account", other: "Something else" } as const;
type Topic = keyof typeof TOPICS;
const SAMPLE_SENT = { reference: "VS-0412" };

const TOPIC_OF: Record<Topic, SupportTopic> = { bookings: "BOOKINGS", payout: "PAYMENTS_PAYOUTS", listing: "LISTING", marketing: "OTHER", account: "ACCOUNT", other: "OTHER" };
/** Requests need a few words of their own to be listed by. The first ones they wrote do. */
const subjectOf = (text: string) => { const line = text.trim().split("\n")[0]; return line.length > 60 ? `${line.slice(0, 60).replace(/\s+\S*$/, "")}…` : line; };

export function ContactPage() {
  const show = useShow(), asked = useParam("topic"), from = useParam("about"), about = ARTICLES.find((a) => a.id === from), { user } = useMe(), overview = useSupportOverview(LIVE), ask = useCreateSupportRequest(), { busy, error, run } = useSaving(), files = usePrivateFiles("vendorSupport");
  const [way, setWay] = useState<Way>(LIVE || show === "write" || asked || about ? "write" : show === "call" ? "call" : "chat"), [topic, setTopic] = useState<Topic | "">(asked && asked in TOPICS ? (asked as Topic) : ""), [ref, setRef] = useState(""), [text, setText] = useState(about ? `I read “${about.title}” but I’m still stuck. ` : ""), [tried, setTried] = useState(false), [sent, setSent] = useState<{ id?: string; reference: string } | null>(!LIVE && show === "sent" ? SAMPLE_SENT : null);
  const again = () => { setSent(null); setText(""); setRef(""); setTried(false); files.clear(); };
  if (sent) return <Ready what="support"><Outcome mood="happy" title="We’ve got your message" actions={<><Btn to="/help">Back to help</Btn><Btn kind="soft" onClick={again}>Send another</Btn></>} below={<p className="text-center"><KitLink className="sell-link" to={sent.id ? `/settings/support?request=${sent.id}` : "/settings/support"}>{sent.id ? "See this request" : "See my requests"}</KitLink></p>}>{LIVE ? "We’ll reply here in the portal, and your notifications will tell you." : `We’ll reply to ${user.email} and here in the portal.`} Your reference is {sent.reference}.</Outcome></Ready>;
  const short = text.trim().length < 15, reach = overview.data?.contact;
  const send = () => {
    if (!topic || short) return setTried(true);
    if (!LIVE) return setSent(SAMPLE_SENT);
    void run(async () => setSent(await ask.mutateAsync({ topic: TOPIC_OF[topic], subject: about?.title ?? (topic === "marketing" ? TOPICS.marketing : subjectOf(text)), message: text.trim(), relatedRef: ref.trim() || undefined, attachments: await files.send() })));
  };
  return (
    <Ready what="support">
      <Page title="Contact us" intro={LIVE ? "Tell us what’s happening. A person reads every message." : "Our help assistant answers simple things. For anything else, a person will."}>
        <Split aside={LIVE
          ? <Group title="Other ways to reach us" note={overview.isError ? "We couldn’t load these. Write to us instead." : undefined}>{reach && <Lines rows={[{ label: "Email", value: <a className="sell-link wrap-anywhere" href={`mailto:${reach.email}`}>{reach.email}</a> }, ...(reach.phone ? [{ label: "Phone", value: <a className="sell-link" href={`tel:${reach.phone.replaceAll(" ", "")}`}>{reach.phone}</a> }] : []), { label: "Hours", value: reach.hours }]} />}<p className="k-soft mt-4 leading-relaxed">Already asked? <KitLink className="sell-link" to="/settings/support">See your requests</KitLink></p></Group>
          : <div className="sell-ways"><PickOne label="How to reach us" value={way} onPick={setWay} items={[{ id: "chat", title: "Chat", note: "Quickest for a simple question", icon: <MessageCircle className="size-5" /> }, { id: "write", title: "Write to us", note: "Best if you need to send files", icon: <Mail className="size-5" /> }, { id: "call", title: "Call", note: "For something urgent today", icon: <Phone className="size-5" /> }]} /></div>
        }>
          {way === "chat" && <Chat name={firstName(user.firstName)} onWrite={() => setWay("write")} />}
          {way === "write" && <div className="k-form">
            <Select label="What’s it about?" value={topic} onChange={(e) => setTopic(e.target.value as Topic)} error={tried && !topic ? "Pick the closest one." : undefined}><option value="">Choose…</option>{(Object.keys(TOPICS) as Topic[]).map((t) => <option key={t} value={t}>{TOPICS[t]}</option>)}</Select>
            <Field label="Booking or payout number" hint="Optional. It helps us find the right one." placeholder="HM-2091 or PO-1032" maxLength={60} value={ref} onChange={(e) => setRef(e.target.value)} />
            <TextArea label="What’s happening?" maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} error={tried && short ? "Tell us a little more so we can help first time." : undefined} />
            {LIVE ? <PrivateFiles label="Screenshots or papers (optional)" hint="PDF, PNG or JPEG, up to 10 MB each. Please don’t send card or bank details." busy={busy} picked={files} /> : <Drop multiple label="Add screenshots or papers" hint="Optional. Please don’t send card or bank details." accept="image/*,.pdf" />}
            <FormAlert message={error} />
            <div className="k-acts"><Btn busy={busy} onClick={send}>Send message</Btn></div>
          </div>}
          {way === "call" && <Group title="Call the partner team" note={CONTACT.hours}><p className="sell-phoneno">{CONTACT.phone}</p><div className="k-acts mt-5"><Btn kind="soft" onClick={async () => toast((await copy(CONTACT.phone)) ? "Number copied" : "We couldn’t copy it. Select the number instead.")}>Copy number</Btn></div><p className="k-soft mt-6 leading-relaxed">We’ll never call you to ask for a password, a code or a card number. If someone does, hang up and <button type="button" className="sell-link" onClick={() => { setWay("write"); setTopic("account"); }}>tell us</button>.</p></Group>}
        </Split>
      </Page>
    </Ready>
  );
}

/* The demo's chat, with scripted answers. BRDRS has no live chat for businesses, so the connected portal doesn't show one. */
const ANSWERS: { is: RegExp; say: string; go?: { to: string; label: string } }[] = [
  { is: /pay|payout|money|bank|release/i, say: "Every booking has its own release date, and your earnings page shows it.", go: { to: "/payments/earnings", label: "See your earnings" } },
  { is: /calendar|ical|double|sync/i, say: "You can link another calendar from the listing. Dates taken there will close here too.", go: { to: "/help/article?id=calendar", label: "Read how" } },
  { is: /review/i, say: "You can reply to any review, and report one that breaks the rules.", go: { to: "/reputation", label: "Go to reviews" } },
  { is: /list|photo|draft|live/i, say: "Open the listing and we’ll show you what’s missing before it can go live.", go: { to: "/listings", label: "Go to listings" } },
];
function Chat({ name, onWrite }: { name: string; onWrite: () => void }) {
  const [lines, setLines] = useState<{ me: boolean; text: string; go?: { to: string; label: string }; hand?: boolean }[]>([{ me: false, text: `Hi ${name}. I’m the BRDRS help assistant. What are you stuck on?` }]), [text, setText] = useState(""), [typing, setTyping] = useState(false), list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [lines, typing]);
  const say = (words: string) => {
    if (!words.trim()) return;
    setLines((l) => [...l, { me: true, text: words.trim() }]); setText(""); setTyping(true);
    const found = ANSWERS.find((a) => a.is.test(words));
    setTimeout(() => { setTyping(false); setLines((l) => [...l, found ? { me: false, text: found.say, go: found.go } : { me: false, text: "I’m not sure about that one. Write to us and a person will pick it up.", hand: true }]); }, 900);
  };
  return (
    <section className="sell-thread sell-support" aria-label="Chat with BRDRS">
      <ol ref={list} tabIndex={0} aria-label="Messages" aria-live="polite">
        {lines.map((l, i) => <li key={i} data-me={l.me ? "" : undefined}><div className="say">{l.text}</div>{l.go && <Btn small kind="soft" to={l.go.to}>{l.go.label}</Btn>}{l.hand && <Btn small kind="soft" onClick={onWrite}>Write to us</Btn>}</li>)}
        {typing && <li><small>BRDRS is typing…</small></li>}
      </ol>
      <footer>
        {lines.length === 1 && <div className="k-acts">{["When do I get paid?", "Link my calendar", "Why isn’t my listing live?"].map((q) => <button key={q} type="button" className="k-btn sm soft" onClick={() => say(q)}>{q}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); say(text); }}><textarea aria-label="Your message" placeholder="Type a message" rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); say(text); } }} /><button type="submit" className="send" aria-label="Send" disabled={!text.trim()}><SendHorizontal aria-hidden /></button></form>
      </footer>
    </section>
  );
}

"use client";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Btn, Empty, Page, SearchBox } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useCan } from "@/lib/api/me";
import { sayIfHelpful } from "@/lib/api/settings";
import { LIVE } from "@/lib/live";
import { tap } from "@/lib/saving";
import { useParam, useShow } from "../lib";
import { Group, Ready, Split } from "../ui";
import { ARTICLES, search, TOPICS, type Topic } from "./data";

const Links = ({ ids }: { ids: string[] }) => <ul className="sell-links">{ids.map((id) => { const a = ARTICLES.find((x) => x.id === id); return a && <li key={id}><KitLink to={`/help/article?id=${id}`}><span>{a.title}</span><ChevronRight aria-hidden /></KitLink></li>; })}</ul>;

const ACCOUNT = [{ to: "/settings/connections", name: "Connect another system" }, { to: "/settings/api-keys", name: "API keys" }, { to: "/settings/close", name: "Pause or close" }];
export function HelpPage() {
  const show = useShow(), owner = useCan()("ACCOUNT"), [find, setFind] = useState(show === "nothing" ? "helicopter" : show === "results" ? "calendar" : ""), [topic, setTopic] = useState<Topic | null>(null);
  const looking = find.trim().length > 1, hits = looking ? search(find) : topic ? ARTICLES.filter((a) => a.topic === topic) : [];
  return (
    <Ready what="the help centre">
      <Page title="How can we help?">
        <div className="sell-find"><SearchBox label="Search help" value={find} onChange={(v) => { setFind(v); setTopic(null); }} /></div>
        {looking || topic ? <>
          <p className="k-soft" role="status">{looking ? `${hits.length} ${hits.length === 1 ? "answer" : "answers"} for “${find.trim()}”` : TOPICS.find((t) => t.id === topic)?.name}</p>
          {hits.length ? <ul className="sell-hits">{hits.map((a) => <li key={a.id}><KitLink to={`/help/article?id=${a.id}`}><b>{a.title}</b><span>{a.intro}</span></KitLink></li>)}</ul> : <Empty mood="lost" title="We don’t have that one" actions={<><Btn to="/help/contact">Ask a person</Btn><Btn kind="soft" onClick={() => setFind("")}>Clear search</Btn></>}>Try fewer words, or tell us what you’re stuck on.</Empty>}
          {topic && <div className="k-acts"><Btn kind="soft" onClick={() => setTopic(null)}>All topics</Btn></div>}
        </> : (
          <Split aside={<><Group title="Still stuck?"><p className="k-soft leading-relaxed">{LIVE ? "Write to us and a person will answer." : "Chat, write or call."} Have your booking or payout number ready if you’ve got one.</p><div className="k-acts mt-5"><Btn to="/help/contact">Contact us</Btn></div></Group>{owner && <Group title="Your account"><ul className="sell-links">{ACCOUNT.map((a) => <li key={a.to}><KitLink to={a.to}><span>{a.name}</span><ChevronRight aria-hidden /></KitLink></li>)}</ul></Group>}</>}>
            <ul className="sell-topics">{TOPICS.map((t) => <li key={t.id}><button type="button" onClick={() => setTopic(t.id)}><b>{t.name}</b><span>{t.line}</span></button></li>)}</ul>
            <Group title={LIVE ? "Good places to start" : "Asked most this week"}><Links ids={["release", "calendar", "decline", "first-reviews"]} /></Group>
          </Split>
        )}
      </Page>
    </Ready>
  );
}

export function ArticlePage() {
  const id = useParam("id"), a = ARTICLES.find((x) => x.id === id);
  return <Ready what="this article">{a ? <One key={a.id} a={a} /> : <Page back={{ to: "/help", label: "Help centre" }} title="Article"><Empty mood="lost" title="We can’t find that article" actions={<Btn to="/help">Search help</Btn>}>It may have a new name. Try a search.</Empty></Page>}</Ready>;
}
function One({ a }: { a: (typeof ARTICLES)[number] }) {
  const [said, setSaid] = useState<"yes" | "no" | null>(null);
  const say = async (yes: boolean) => { if (!LIVE || (await tap(() => sayIfHelpful(a.id, yes)))) { setSaid(yes ? "yes" : "no"); if (yes) toast("Thanks for telling us"); } };
  return (
    <Page back={{ to: "/help", label: "Help centre" }} title={a.title}>
      <Split aside={<><Group title="Read next"><Links ids={a.more} /></Group></>}>
        <article className="sell-article">
          <p className="intro">{a.intro}</p>
          {a.parts.map((p) => <section key={p.title}><h2>{p.title}</h2>{p.text && <p>{p.text}</p>}{p.steps && <ol>{p.steps.map((s) => <li key={s}>{s}</li>)}</ol>}</section>)}
        </article>
        {a.go && <div className="k-acts"><Btn to={a.go.to}>{a.go.label}</Btn></div>}
        <div className="sell-said" role="status">{said ? <p>{said === "yes" ? "Good to know. Thank you." : <>Sorry about that. <KitLink className="sell-link" to={`/help/contact?about=${a.id}`}>Ask a person instead</KitLink></>}</p> : <><p>Did this help?</p><Btn small kind="ghost" onClick={() => say(true)}>Yes</Btn><Btn small kind="ghost" onClick={() => say(false)}>No</Btn></>}</div>
      </Split>
    </Page>
  );
}

"use client";
import { useState } from "react";
import { Star } from "lucide-react";
import { BarList } from "@/kit/charts";
import { Avatar, Btn, Empty, Notice, Page, PickOne, Pills, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { firstName, longDay, plural, useParam, useShow } from "../lib";
import { Group, Ready, Sheet, Split } from "../ui";
import { MENTIONS, SCORE, setReview, useReviews, type Review } from "./store";

export function ReviewsPage() {
  const show = useShow(), focus = useParam("id"), all = useReviews(), list = show === "empty" ? [] : all;
  const [which, setWhich] = useState<"all" | "todo" | "low">(show === "waiting" ? "todo" : "all"), todo = list.filter((r) => !r.reply && !r.reported);
  const rows = which === "todo" ? todo : which === "low" ? list.filter((r) => r.stars < 4) : list;
  return (
    <Ready what="your reviews">
      <Page title="Reviews" intro={list.length ? `${plural(todo.length, "review is", "reviews are")} waiting for a reply. Replies are public, so write for the next guest too.` : undefined} actions={list.length > 0 && <Btn to="/reputation/ask">Ask for reviews</Btn>}>
        {!list.length ? <Empty mood="waiting" title="No reviews yet" actions={<><Btn to="/reputation/ask">Ask past guests</Btn><Btn kind="soft" to="/help/article?id=first-reviews">How to get your first reviews</Btn></>}>Guests can review you after their visit. You can also ask people who came before you joined BRDRS.</Empty> : (
          <Split aside={
            <>
              <section className="sell-score"><b>{SCORE.average}</b><p><Star aria-hidden />out of 5, from {plural(SCORE.count, "review")}</p></section>
              <Group title="What guests mention"><BarList label="What guests mention" items={MENTIONS} /></Group>
            </>
          }>
            <Pills label="Show" value={which} onPick={setWhich} items={[{ id: "all", name: "All" }, { id: "todo", name: "Waiting for a reply" }, { id: "low", name: "3 stars or fewer" }]} />
            {rows.length ? <ul className="sell-reviews">{rows.map((r) => <OneReview key={r.id} r={r} open={focus === r.id ? show : null} />)}</ul> : <Empty mood="happy" title={which === "todo" ? "Every review has a reply" : "Nothing here"} actions={<Btn kind="soft" onClick={() => setWhich("all")}>Show all reviews</Btn>}>{which === "todo" ? "Guests notice. New ones will show up here." : "No low scores to deal with."}</Empty>}
          </Split>
        )}
      </Page>
    </Ready>
  );
}

const WHY = [{ id: "never", title: "They never came", note: "There’s no booking for this person" }, { id: "advert", title: "It’s an advert", note: "It sends people to another business" }, { id: "hate", title: "Hateful or threatening" }, { id: "private", title: "Shares private details", note: "A phone number, address or someone’s name" }, { id: "swap", title: "They asked for money or a favour", note: "A good review in exchange for something" }] as const;
function OneReview({ r, open }: { r: Review; open: string | null }) {
  const [writing, setWriting] = useState(open === "reply"), [text, setText] = useState(r.reply ?? ""), [report, setReport] = useState(open === "report"), [why, setWhy] = useState<(typeof WHY)[number]["id"] | null>(null), [note, setNote] = useState("");
  const name = firstName(r.guest), save = () => { const old = r.reply; setReview(r.id, { reply: text.trim() || undefined }); setWriting(false); toast(text.trim() ? "Reply posted" : "Reply removed", { label: "Undo", run: () => { setReview(r.id, { reply: old }); setText(old ?? ""); } }); };
  return (
    <li>
      <header><Avatar name={r.guest} /><div><h2>{r.guest}</h2><small>{r.from}. {r.visit}</small></div><span className="sell-stars" aria-label={`${r.stars} out of 5`}><Star aria-hidden />{r.stars}</span></header>
      <p className="text">{r.text}</p>
      <small>{r.listing}, {longDay(r.on)}</small>
      {r.reported && <Notice tone="warn" title="Reported to BRDRS">Someone will read it. It stays up until they decide, and we’ll email you either way.</Notice>}
      {r.reply && !writing && <blockquote><b>You replied</b>{r.reply}</blockquote>}
      {writing ? (
        <div className="k-form">
          <TextArea label={`Reply to ${name}`} hint={r.stars < 4 ? "Thank them, say what you’ve changed, and keep it short." : "Anyone looking at your page can read this."} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="k-acts"><Btn small onClick={save} disabled={!text.trim() && !r.reply}>{r.reply ? "Save reply" : "Post reply"}</Btn><Btn small kind="soft" onClick={() => { setWriting(false); setText(r.reply ?? ""); }}>Cancel</Btn></div>
        </div>
      ) : <div className="k-acts"><Btn small kind={r.reply ? "soft" : "white"} onClick={() => setWriting(true)}>{r.reply ? "Edit reply" : "Reply"}</Btn>{!r.reported && <Btn small kind="soft" onClick={() => setReport(true)}>Report</Btn>}</div>}
      <Sheet open={report} onClose={() => setReport(false)} title="Report this review" actions={<><Btn kind="danger" disabled={!why} onClick={() => { setReview(r.id, { reported: why ?? undefined }); setReport(false); toast("Review reported"); }}>Send report</Btn><Btn kind="soft" onClick={() => setReport(false)}>Cancel</Btn></>}>
        <div className="k-form"><p className="k-soft leading-relaxed">We take down reviews that break the rules. We leave up honest ones, even when they’re hard to read. A calm reply usually helps more.</p><PickOne label="What’s wrong with it" value={why} onPick={setWhy} items={WHY.map((w) => ({ ...w }))} />{why && <TextArea label="Anything that helps us check" hint="Optional" value={note} onChange={(e) => setNote(e.target.value)} />}</div>
      </Sheet>
    </li>
  );
}

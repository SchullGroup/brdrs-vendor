"use client";
import { useState } from "react";
import { Star } from "lucide-react";
import { Failed, Loaded, Pager } from "@/components/parts";
import { Avatar, Btn, Empty, Notice, Page, PickOne, Pills, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useDeleteReviewResponse, useRespondToReview, useReviews, type Review, type ReviewList } from "@/lib/api/insights";
import { useCan } from "@/lib/api/me";
import { firstName, longDay, plural, useParam, useShow } from "../lib";
import { Confirm, Ready, Sheet, Split } from "../ui";
import { reportReview, useReported } from "./store";

type Which = "all" | "todo" | "replied";
const FILTER = { all: "all", todo: "needs-response", replied: "replied" } as const;
export function ReviewsPage() {
  // Opens on the reviews that need a reply. With none waiting, or a link to one review, it opens on all of them.
  const show = useShow(), asked = useParam("id"), [picked, setPicked] = useState<Which | null>(show === "waiting" ? "todo" : asked ? "all" : null), [page, setPage] = useState(1), which = picked ?? "todo";
  const list = useReviews({ filter: FILTER[which], page, limit: 20 });
  if (!picked && list.data) setPicked(list.data.responseStatus.awaitingReply ? "todo" : "all");
  return <Ready what="your reviews"><Loaded query={list} what="your reviews">{(data) => <Inbox data={show === "empty" ? { ...data, summary: { ...data.summary, count: 0 } } : data} which={which} onWhich={(w) => { setPicked(w); setPage(1); }} page={page} onPage={setPage} />}</Loaded></Ready>;
}
function Inbox({ data, which, onWhich, page, onPage }: { data: ReviewList; which: Which; onWhich: (w: Which) => void; page: number; onPage: (n: number) => void }) {
  const show = useShow(), focus = useParam("id"), { summary, responseStatus: { awaitingReply: todo }, reviews } = data, most = Math.max(1, ...Object.values(summary.distribution));
  if (!summary.count) return <Page title="Reviews"><Empty mood="waiting" title="No reviews yet" actions={<><Btn to="/reputation/ask">Ask past guests</Btn><Btn kind="soft" to="/help/article?id=first-reviews">How to get your first reviews</Btn></>}>Guests can review you after their visit. You can also ask people who came before you joined BRDRS.</Empty></Page>;
  return (
    <Page title="Reviews" intro={`${todo ? `${plural(todo, "review is", "reviews are")} waiting for a reply.` : "Every review has a reply."} Replies are public, so write for the next guest too.`} actions={<Btn kind="soft" to="/reputation/ask">Ask for reviews</Btn>}>
      <Split aside={
        <section className="k-card sell-score" aria-labelledby="sell-score">
          <h2 id="sell-score" className="sr-only">Your score</h2>
          <p><b>{summary.average}</b><span><Star aria-hidden />out of 5<small>{plural(summary.count, "review")}</small></span></p>
          <ol aria-label="How the scores spread">{(["5", "4", "3", "2", "1"] as const).map((n) => <li key={n}><span>{n}<span className="sr-only"> {n === "1" ? "star" : "stars"}</span></span><i aria-hidden><i style={{ width: `${(summary.distribution[n] / most) * 100}%` }} /></i><span>{summary.distribution[n]}</span></li>)}</ol>
        </section>
      }>
        <div className="sell-quiet"><Pills label="Show" value={which} onPick={onWhich} items={[{ id: "todo", name: todo ? `Waiting for a reply (${todo})` : "Waiting for a reply" }, { id: "replied", name: "Replied" }, { id: "all", name: "All" }]} /></div>
        {reviews.length ? <ul className="sell-reviews">{reviews.map((r) => <OneReview key={r.id} r={r} open={focus === r.id ? show : null} />)}</ul> : <Empty mood="happy" title={which === "todo" ? "Every review has a reply" : "Nothing here"} actions={<Btn kind="soft" onClick={() => onWhich("all")}>Show all reviews</Btn>}>{which === "todo" ? "Guests notice. New ones will show up here." : "You haven’t replied to anyone yet."}</Empty>}
        <Pager label="Review pages" page={page} totalPages={data.pagination.totalPages} onPage={onPage} />
      </Split>
    </Page>
  );
}

const WHY = [{ id: "never", title: "They never came", note: "There’s no booking for this person" }, { id: "advert", title: "It’s an advert", note: "It sends people to another business" }, { id: "hate", title: "Hateful or threatening" }, { id: "private", title: "Shares private details", note: "A phone number, address or someone’s name" }, { id: "swap", title: "They asked for money or a favour", note: "A good review in exchange for something" }] as const;
function OneReview({ r, open }: { r: Review; open: string | null }) {
  const can = useCan()("BOOKINGS", "EDIT"), reported = !!useReported()[r.id], post = useRespondToReview(), remove = useDeleteReviewResponse(), mine = r.response?.text;
  const [writing, setWriting] = useState(open === "reply"), [text, setText] = useState(mine ?? ""), [report, setReport] = useState(open === "report"), [taking, setTaking] = useState(false), [why, setWhy] = useState<(typeof WHY)[number]["id"] | null>(null), [note, setNote] = useState("");
  const name = firstName(r.authorName), save = () => post.mutate({ id: r.id, response: text.trim() }, { onSuccess: () => { setWriting(false); toast(mine ? "Reply updated" : "Reply posted"); } });
  return (
    <li>
      <header><Avatar name={r.authorName} /><div><h2>{r.authorName}</h2><small><span className="sell-stars" aria-label={`${r.rating} out of 5`}><Star aria-hidden />{r.rating}</span>{longDay(r.createdAt)}{r.bookingReference ? `, booking ${r.bookingReference}` : ". No booking on record"}</small></div></header>
      <p className="text">{r.comment}</p>
      {reported && <Notice tone="warn" title="Reported to BRDRS">Someone will read it. It stays up until they decide, and we’ll email you either way.</Notice>}
      {mine && !writing && <blockquote><b>You replied</b>{mine}</blockquote>}
      {writing ? (
        <div className="k-form">
          <TextArea label={`Reply to ${name}`} hint={r.rating < 4 ? "Thank them, say what you’ve changed, and keep it short." : "Anyone looking at your page can read this."} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
          <Failed error={post.error} fallback="We couldn’t post your reply. Try again." />
          <div className="k-acts"><Btn small onClick={save} busy={post.isPending} disabled={!text.trim() || text.trim() === mine}>{mine ? "Save reply" : "Post reply"}</Btn><Btn small kind="soft" onClick={() => { setWriting(false); setText(mine ?? ""); }}>Cancel</Btn></div>
        </div>
      ) : can && <div className="acts">{!mine && <Btn small onClick={() => setWriting(true)}>Reply</Btn>}{mine && <><button type="button" onClick={() => setWriting(true)}>Edit reply</button><button type="button" onClick={() => setTaking(true)}>Remove reply</button></>}{!reported && <button type="button" onClick={() => setReport(true)}>Report</button>}</div>}
      <Confirm open={taking} onClose={() => setTaking(false)} title="Remove your reply?" action="Remove reply" danger busy={remove.isPending} onConfirm={() => remove.mutate(r.id, { onSuccess: () => { setText(""); toast("Reply removed"); }, onSettled: () => setTaking(false) })}>{name}’s review stays up without it. You can write a new one at any time.</Confirm>
      <Sheet open={report} onClose={() => setReport(false)} title="Report this review" actions={<><Btn kind="danger" disabled={!why} onClick={() => { if (why) reportReview(r.id, why); setReport(false); toast("Review reported"); }}>Send report</Btn><Btn kind="soft" onClick={() => setReport(false)}>Cancel</Btn></>}>
        <div className="k-form"><p className="k-soft leading-relaxed">We take down reviews that break the rules. We leave up honest ones, even when they’re hard to read. A calm reply usually helps more.</p><PickOne label="What’s wrong with it" value={why} onPick={setWhy} items={WHY.map((w) => ({ ...w }))} />{why && <TextArea label="Anything that helps us check" hint="Optional" value={note} onChange={(e) => setNote(e.target.value)} />}</div>
      </Sheet>
    </li>
  );
}

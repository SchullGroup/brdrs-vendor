"use client";
import { useState } from "react";
import { Pager } from "@/components/parts";
import { Avatar, Btn, Empty, FormAlert, Page, Pills, TextArea } from "@/kit/kit";
import { useAnswerQuestion, useQuestions, type Question } from "@/lib/api/messages";
import { useSaving } from "@/lib/saving";
import { longDay } from "../lib";
import { Ready } from "../ui";

/** What people ask on a listing's page. The answer goes there for everyone. */
export function Questions() {
  const [waiting, setWaiting] = useState(true), [page, setPage] = useState(1), query = useQuestions(waiting, page), data = query.data, left = data?.waiting ?? 0;
  return (
    <Ready what="your questions" area="BOOKINGS" query={query}>
      <Page back={{ to: "/messages", label: "Messages" }} title="Questions" intro="Asked by people looking at your listings. Everyone who opens the listing can read your answer.">
        <Pills label="Show" value={waiting ? "waiting" : "answered"} onPick={(id) => { setWaiting(id === "waiting"); setPage(1); }} items={[{ id: "waiting", name: left ? `Waiting for you (${left})` : "Waiting for you" }, { id: "answered", name: "Answered" }]} />
        {data?.questions.length ? <ul className="sell-reviews">{data.questions.map((q) => <One key={q.id} q={q} />)}</ul> : <Empty mood={waiting ? "happy" : "waiting"} title={waiting ? "Nothing to answer" : "No answers yet"} actions={<Btn kind="soft" to="/messages">Back to messages</Btn>}>{waiting ? "New questions show up here." : "Your answers show up here, and on the listing."}</Empty>}
        <Pager label="Question pages" page={page} totalPages={data?.pagination.totalPages ?? 1} onPage={setPage} />
      </Page>
    </Ready>
  );
}

function One({ q }: { q: Question }) {
  const [writing, setWriting] = useState(false), [text, setText] = useState(q.answer ?? ""), save = useAnswerQuestion(), { busy, error, run, clear } = useSaving();
  const close = () => { setWriting(false); setText(q.answer ?? ""); clear(); };
  return (
    <li>
      <header><Avatar name={q.askedBy} /><div><h2>{q.askedBy}</h2><small>{q.listing.title}, {longDay(q.askedAt)}</small></div></header>
      <p className="text">{q.question}</p>
      {q.answer && !writing && <blockquote><b>You answered</b>{q.answer}</blockquote>}
      {writing ? (
        <form className="k-form" onSubmit={async (e) => { e.preventDefault(); if (await run(() => save.mutateAsync({ id: q.id, answer: text.trim() }), q.answer ? "Answer updated" : "Answer posted")) setWriting(false); }}>
          <TextArea label={`Answer ${q.askedBy}`} hint="Leave out phone numbers, emails and links." value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
          <FormAlert message={error} />
          <div className="k-acts"><Btn small type="submit" busy={busy} disabled={text.trim().length < 2 || text.trim() === q.answer}>{q.answer ? "Save answer" : "Post answer"}</Btn><Btn small kind="soft" onClick={close}>Cancel</Btn></div>
        </form>
      ) : <div className="acts">{q.answer ? <button type="button" onClick={() => setWriting(true)}>Edit answer</button> : <Btn small onClick={() => setWriting(true)}>Answer</Btn>}</div>}
    </li>
  );
}

"use client";
/* Pieces the pages about where a business stands share. */
import { useState, type ReactNode } from "react";
import { Btn, FormAlert, Status, TextArea } from "@/kit/kit";
import { useSaving } from "@/lib/saving";
import { LOOK, type Business, type Standing } from "./businesses";
import { countryOf } from "./data";

export const pim = (b: Pick<Business, "country">) => (countryOf(b.country).mash ? "mash" : "detty") as "mash" | "detty";
export const Title = ({ b, standing, title, children }: { b: Pick<Business, "name">; standing: Standing; title: string; children: ReactNode }) => <header className="j-title"><Status tone={LOOK[standing].tone}>{`${b.name}: ${LOOK[standing].label.toLowerCase()}`}</Status><h1 tabIndex={-1}>{title}</h1><p>{children}</p></header>;
/** What the reviewer wrote. */
export const Said = ({ children }: { children: ReactNode }) => <figure className="grid gap-3"><blockquote className="j-quote">{children}</blockquote><small className="k-soft">From the BRDRS review team</small></figure>;
export const Effects = ({ rows }: { rows: [string, string][] }) => <ul className="j-effects">{rows.map(([name, what]) => <li key={name}><b>{name}</b><p>{what}</p></li>)}</ul>;

/** Something the review team asked, and the box to answer it in. */
export function Question({ title, ask, hint, answer, onSave, onEdit }: { title: string; ask: ReactNode; hint?: string; answer: string; onSave: (answer: string) => unknown; onEdit?: () => void }) {
  const [text, setText] = useState(answer), [editing, setEditing] = useState(false), { busy, error, run } = useSaving(), short = text.trim().length < 10;
  return (
    <section className="grid gap-4">
      <div className="flex items-center gap-3"><h2 className="k-h2">{title}</h2>{answer && <Status tone="good">Answered</Status>}</div>
      <Said>{ask}</Said>
      {answer && !editing ? <p className="leading-relaxed">{answer} <button type="button" className="k-link -my-3 ml-2 cursor-pointer py-3" onClick={() => { setEditing(true); onEdit?.(); }}>Change</button></p>
        : <form className="k-form" onSubmit={async (e) => { e.preventDefault(); if (!short && (await run(async () => onSave(text.trim())))) setEditing(false); }}><TextArea label="Your answer" hint={hint} value={text} onChange={(e) => setText(e.target.value)} /><FormAlert message={error} /><div><Btn type="submit" kind="soft" busy={busy} disabled={short}>Save my answer</Btn></div></form>}
    </section>
  );
}

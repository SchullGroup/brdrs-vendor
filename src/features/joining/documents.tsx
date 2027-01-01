"use client";
/* Asking for a document, and saying plainly what is wrong with one. In the demo, files never leave the device. */
/* eslint-disable @next/next/no-img-element -- previews are files on this device */
import { useState } from "react";
import { Check, FileText, IdCard } from "lucide-react";
import { Status } from "@/kit/kit";
import { LIVE } from "@/lib/live";
import { UploadError } from "@/lib/upload";
import { errorMessage } from "@/lib/api/client";
import { EXTRAS, PAPERS, type DocId } from "./data";
import type { Doc, DocState } from "./draft";

const WRONG: Partial<Record<DocState, { title: string; fix: string }>> = {
  blurry: { title: "Too blurry to read", fix: "Lay it flat near a window and take it again, close enough to read the small print." },
  type: { title: "We can't open this kind of file", fix: "Send a photo or a PDF." },
  big: { title: "This file is over 10 MB", fix: "A photo from your phone is usually smaller. Try that." },
  wrong: { title: "This looks like a different document", fix: "Check you picked the right file, then add it again." },
  failed: { title: "That didn't upload", fix: "Check your connection and try again." },
  refused: { title: "We need this one again", fix: "Add a new photo, or a newer copy." },
};
/** Puts a file somewhere private and says where. The demo has nowhere to put one. */
export type Send = (file: File, onProgress: (percent: number) => void) => Promise<string>;
export const readable = (doc: Doc | undefined) => doc?.state === "ok";

/** What we can tell before anything is sent: the kind of file, its size, and whether a photo is big enough to read. */
async function check(file: File): Promise<DocState> {
  if (!/\.(pdf|jpe?g|png|webp|heic)$/i.test(file.name)) return "type";
  if (file.size > 10 * 1024 * 1024) return "big";
  if (!/\.(jpe?g|png|webp)$/i.test(file.name)) return "ok";
  try {
    const picture = await createImageBitmap(file), short = Math.min(picture.width, picture.height);
    picture.close();
    return short < 500 ? "blurry" : "ok";
  } catch { return "type"; }
}

/** Pictures of the files picked, for as long as the page is open. */
const pictures = new Map<string, string>();

export function DocRow({ name, ask, doc, onDoc, note, send }: { name: string; ask: string; doc?: Doc; onDoc: (doc: Doc) => void; note?: string; send?: Send }) {
  const [percent, setPercent] = useState(0);
  const wrong = doc && WRONG[doc.state], pic = doc && pictures.get(doc.name);
  const take = async (file: File | undefined) => {
    if (!file) return;
    if (/^image\/(jpeg|png|webp)$/.test(file.type)) { const old = pictures.get(file.name); if (old) URL.revokeObjectURL(old); pictures.set(file.name, URL.createObjectURL(file)); }
    onDoc({ state: "uploading", name: file.name });
    setPercent(0);
    const [state] = await Promise.all([check(file), send ? null : new Promise((r) => setTimeout(r, 1300))]);
    if (!send || state !== "ok") return onDoc({ state, name: file.name });
    try { onDoc({ state, name: file.name, key: await send(file, setPercent) }); } catch (e) { onDoc({ state: "failed", name: file.name, why: e instanceof UploadError ? e.message : errorMessage(e, "Try again in a moment.") }); }
  };
  return (
    <li data-state={doc?.state} data-bad={wrong ? "" : undefined}>
      <span className="pic" aria-hidden>{pic ? <img src={pic} alt="" /> : doc?.state === "ok" ? <Check /> : name === PAPERS.id.name ? <IdCard /> : <FileText />}</span>
      <div className="min-w-0" aria-live="polite">
        <b>{name}</b>
        {wrong ? <><em>{wrong.title}</em><small>{note ?? doc.why ?? wrong.fix}</small></> : <small>{doc?.state === "uploading" ? `Adding ${doc.name}` : doc ? doc.name : ask}</small>}
        {doc?.state === "uploading" && <span className="run"><i style={send && { animation: "none", transform: `scaleX(${Math.max(6, percent) / 100})` }} /></span>}
      </div>
      <div className="act">
        {doc?.state === "ok" && <Status tone="good">{LIVE ? "Added" : "Looks readable"}</Status>}
        {doc?.state !== "uploading" && <label className={`k-btn sm ${doc?.state === "ok" ? "ghost" : "soft"}`}>{doc?.state === "ok" ? "Change" : wrong ? "Try again" : "Add"}<span className="sr-only"> {name}</span><input type="file" className="sr-only" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} /></label>}
      </div>
    </li>
  );
}

interface Papers { docs: Partial<Record<DocId, Doc>>; onDoc: (id: DocId, doc: Doc) => void; upload?: (id: DocId, ...file: Parameters<Send>) => Promise<string> }
export function DocList({ ids, docs, onDoc, upload, extra }: Papers & { ids: DocId[]; /** For papers nobody has to send: the practice link would only get in the way. */ extra?: boolean }) {
  // For looking around without a real document to hand.
  const practise = () => ids.filter((id) => !readable(docs[id])).forEach((id, i) => {
    setTimeout(() => onDoc(id, { state: "uploading", name: `practice-${id}.jpg` }), i * 260);
    setTimeout(() => onDoc(id, { state: "ok", name: `practice-${id}.jpg` }), 1300 + i * 260);
  });
  return (
    <div>
      <ul className="j-docs">{ids.map((id) => <DocRow key={id} name={PAPERS[id].name} ask={PAPERS[id].ask} doc={docs[id]} onDoc={(doc) => onDoc(id, doc)} send={upload && ((...file) => upload(id, ...file))} />)}</ul>
      {!LIVE && !extra && ids.some((id) => !docs[id]) && <p className="j-cap">Only looking around? <button type="button" className="k-link -my-3 cursor-pointer py-3" onClick={practise}>Use practice files</button></p>}
    </div>
  );
}

/** Insurance: worth sending if they have it, and never in the way if they don't. */
export const IfYouHaveIt = (papers: Papers) => (
  <section className="grid gap-3">
    <h3 className="font-display text-[22px] font-extrabold tracking-[-0.03em]">If you have it</h3>
    <p className="text-(--soft)">You don&apos;t need insurance to join. Businesses that have it get priority.</p>
    <DocList ids={EXTRAS} {...papers} extra />
  </section>
);

/** How to take a photo that gets through the first time. */
export const PhotoTip = () => (
  <figure className="j-frame">
    <div className="shot" aria-hidden>
      <span className="corner top-[12%] left-[9%] rounded-tl-xl border-r-0! border-b-0!" /><span className="corner top-[12%] right-[9%] rounded-tr-xl border-b-0! border-l-0!" /><span className="corner bottom-[12%] left-[9%] rounded-bl-xl border-t-0! border-r-0!" /><span className="corner right-[9%] bottom-[12%] rounded-br-xl border-t-0! border-l-0!" />
      <div className="paper"><i className="h-18 w-14" /><div className="grid content-start gap-2.5"><i className="h-2.5 w-4/5" /><i className="h-2.5 w-3/5" /><i className="h-2.5 w-full" /><i className="h-2.5 w-2/5" /></div></div>
    </div>
    <figcaption className="k-soft text-[15px] leading-relaxed">Flat, near a window, all four corners showing. If you can read the small print on your screen, so can we.</figcaption>
  </figure>
);

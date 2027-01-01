"use client";
/* An application on BRDRS. The answers live there; this device keeps only the private link that opens them,
   and what has been typed since the last save, which goes when the page does. */
import { useEffect, useRef } from "react";
import { useApplication, useJoining, type Answers, type Application, type Pass } from "@/lib/api/joining";
import { uploadPrivateFile } from "@/lib/upload";
import { countryOf, type DocId } from "./data";
import { EMPTY, fullPhone, type Doc, type Draft } from "./draft";
import { persisted } from "./persist";

const link = persisted("brdrs-join-link", { id: "", key: "" });
export const usePass = (): Pass | null => { const { id, key } = link.use(); return id ? { id, key } : null; };
/** Read from the device itself: `usePass` is null for the first moment after a reload. */
export const hasLink = () => Boolean(link.get().id);
export const keepLink = (pass: Pass) => link.set({ id: pass.id, key: pass.key ?? "" });
export const forgetLink = () => link.set({ id: "", key: "" });
/** The private link to a claim, kept the same way. */
const claimLink = persisted("brdrs-claim-link", { id: "", key: "" });
export const useClaimPass = (): Pass | null => { const { id, key } = claimLink.use(); return id ? { id, key } : null; };
export const keepClaim = (pass: Pass | null) => claimLink.set({ id: pass?.id ?? "", key: pass?.key ?? "" });

const typed = persisted<{ id: string; d: Partial<Draft> }>(null, { id: "", d: {} });
/** Both the page for joining and the one for another business type into this, one application at a time. */
const typedFor = (id: string) => (typed.get().id === id ? typed.get().d : {});

/** One save at a time, so an older answer can't land on top of a newer one. */
let line: Promise<unknown> = Promise.resolve();
const inLine = <T,>(job: () => Promise<T>): Promise<T> => { const next = line.then(job); line = next.catch(() => {}); return next; };

const ANSWERS = ["type", "country", "name", "line", "address", "city", "also", "link", "person", "role", "phone", "email", "signed", "agreed"] as const;
const PAYOUT = ["method", "bank", "holder", "last4"] as const;
/** The first email saved is sent the private link, so it has to be one they meant. */
const isEmail = (v: unknown) => /^\S+@\S+\.\S+$/.test(String(v).trim());

export function docsOf(a: Application): Draft["docs"] {
  const docs: Draft["docs"] = {};
  for (const p of a.papers) if (p.kind !== "appeal") docs[p.kind] ??= p.status === "REFUSED" ? { state: "refused", name: p.name, why: p.note ?? undefined } : { state: "ok", name: p.name };
  return docs;
}
function draftOf(a: Application): Partial<Draft> {
  const p = a.payout, { phone = "", country = "" } = a.answers, dial = `${countryOf(country).dial} `;
  return { ...a.answers, phone: phone.startsWith(dial) ? phone.slice(dial.length) : phone, begun: true, ...(p && "bank" in p && { method: p.method, bank: p.bank, holder: p.holder, last4: p.last4 }), docs: docsOf(a) };
}
/** What BRDRS has, on its own: for pages that only read it. */
export const savedDraft = (a: Application): Draft => ({ ...EMPTY, ...draftOf(a) });

/** An application as a form works on it. `mine` is for an owner who is signed in: no link, and no application until something is saved. */
export function useWorking(pass: Pass | null, { mine = false, start, onStart }: { mine?: boolean; start?: Partial<Draft>; onStart?: (pass: Pass) => void } = {}) {
  const query = useApplication(pass), act = useJoining(), id = pass?.id ?? "", now = typed.use(), edits = now.id === id ? now.d : {}, app = query.data;
  // An upload can finish after the application it belongs to has been made, so what runs later asks for the id again.
  const at = useRef(id), starting = useRef<Promise<Pass> | null>(null);
  useEffect(() => { at.current = id; if (!id) starting.current = null; }, [id]);
  const draft: Draft = { ...EMPTY, ...start, ...(app && draftOf(app)), ...edits, docs: { ...(app && docsOf(app)), ...edits.docs } };

  const change = (c: Partial<Draft>) => typed.set({ id: at.current, d: { ...typedFor(at.current), ...c } });
  /** Keeps what isn't saved yet, or has been typed over since. */
  const settle = (from: string, isSaved: (k: string, v: unknown) => boolean) => typed.set({ id: at.current, d: Object.fromEntries(Object.entries(typedFor(from)).filter(([k, v]) => !isSaved(k, v))) });
  const unsaved = (email: boolean): Answers => {
    const d: Partial<Draft> = { ...(at.current ? {} : start), ...typedFor(at.current) };
    return Object.fromEntries(ANSWERS.filter((k) => d[k] !== undefined && !(["type", "country", "role"].includes(k) && !d[k]) && (k !== "email" || (email && (!d.email || isEmail(d.email))))).map((k) => [k, d[k]]));
  };

  const wire = (answers: Answers): Answers => (answers.phone ? { ...answers, phone: fullPhone(answers.phone, answers.country ?? draft.country) } : answers);

  /** The application, made the first time it is needed. */
  const opened = async (): Promise<Pass> => {
    // Read again: an email corrected a moment ago changed the key.
    if (pass) { const held = link.get(); return pass.key && held.id === pass.id ? held : pass; }
    starting.current ??= (async () => {
      const answers = unsaved(true), made = await act.start(wire(answers), mine);
      at.current = made.id;
      settle("", (k, v) => k in answers && answers[k as keyof Answers] === v);
      onStart?.(made);
      return made;
    })().catch((error) => { starting.current = null; throw error; });
    return starting.current;
  };
  /** Sends what has been typed since the last save. The email waits until they say they're done with it. */
  const save = (email = true) => inLine(async () => {
    const to = await opened(), answers = unsaved(email);
    if (!Object.keys(answers).length) return;
    const key = await act.save(to, wire(answers));
    if (key) keepLink({ id: to.id, key });
    settle(to.id, (k, v) => k in answers && answers[k as keyof Answers] === v);
  });
  /** The full account number is sent from here and kept nowhere. */
  const pay = (to: { number: string } | { sameAs: string }) => inLine(async () => {
    const it = await opened();
    await act.pay(it, "sameAs" in to ? to : { method: draft.method, bank: draft.bank.trim(), holder: draft.holder.trim(), number: to.number });
    settle(it.id, (k) => (PAYOUT as readonly string[]).includes(k));
  });

  /** A half-typed account goes when they leave: the full number went with the page. */
  const dropPay = () => typed.set({ id: at.current, d: Object.fromEntries(Object.entries(typedFor(at.current)).filter(([k]) => !(PAYOUT as readonly string[]).includes(k))) });

  const setDoc = (kind: DocId, doc: Doc) => {
    const others = Object.fromEntries(Object.entries(typedFor(at.current).docs ?? {}).filter(([k]) => k !== kind));
    change({ docs: doc.state === "ok" ? others : { ...others, [kind]: doc } });
  };
  const upload = async (kind: DocId, file: File, onProgress: (percent: number) => void) => {
    const objectKey = await uploadPrivateFile(file, { folder: "vendorApplications", onProgress });
    await inLine(async () => {
      const to = await opened(), { papers } = await act.addPaper(to, kind, { name: file.name, objectKey, sizeBytes: file.size });
      // Somebody at BRDRS may have looked at the one before, and those stay.
      for (const old of papers.filter((p) => p.kind === kind && p.status === "SENT").slice(1)) await act.removePaper(to, old.id).catch(() => {});
    });
    return objectKey;
  };
  const submit = () => inLine(async () => act.submit(await opened()));

  return { app, query, draft, change, save, pay, dropPay, setDoc, upload, submit, payTouched: PAYOUT.some((k) => k in edits) };
}

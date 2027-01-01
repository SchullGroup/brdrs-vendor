"use client";
/* eslint-disable @next/next/no-img-element -- photos come from any host */
/* Parts the selling pages share, built on the portal kit. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type FocusEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { UseQueryResult } from "@tanstack/react-query";
import { Check, Copy, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { Btn, Confirm as KitConfirm, Empty, Field, Loading, Notice, Sheet as KitSheet } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { ApiError } from "@/lib/api/client";
import { useCan, type AccessArea, type AccessLevelCode } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { copy, sign, uid, useShow } from "./lib";
import { photoSrc } from "./photos";
import "./selling.css";

type Asked = Pick<UseQueryResult, "data" | "error" | "isLoading" | "fetchStatus" | "refetch">;
/** The endings every page shares: loading, couldn't load, and a role that can't see it. Give it the page's query, or several.
    A 404 is left to the page, which knows what it was looking for: show its "can't find" when there is no data. */
export function Ready({ what, area, level, query, children }: { what: string; area?: AccessArea; level?: AccessLevelCode; query?: Asked | Asked[]; children: ReactNode }) {
  const show = useShow(), can = useCan();
  const [tried, setTried] = useState(false);
  const asked = LIVE && query ? [query].flat() : [], failed = asked.filter((q) => q.data === undefined && (q.error ? statusOf(q.error) !== 404 : q.fetchStatus === "paused"));
  if ((area && !can(area, level)) || show === "no-access" || failed.some((q) => statusOf(q.error) === 403)) return <Empty mood="asleep" title="Your role can’t open this" actions={<Btn to="/" kind="soft">Go to overview</Btn>}>Ask the business owner to give you access to {what}.</Empty>;
  if (show === "loading" || asked.some((q) => q.isLoading)) return <Loading>Loading {what}…</Loading>;
  if ((show === "error" && !tried) || failed.length) return <Empty mood="oops" title={`We couldn’t load ${what}`} actions={<Btn onClick={() => { setTried(true); failed.forEach((q) => q.refetch()); }}>Try again</Btn>}>Check your connection. Nothing you saved has been lost.</Empty>;
  return children;
}
const statusOf = (error: unknown) => (error instanceof ApiError ? error.status : undefined);

/* Next keeps the page you leave mounted but hidden. A sheet left open there goes on blocking clicks on the new page,
   so these close it on the way out. Drop them once the kit's Sheet does this itself. */
function CloseOnLeave() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const d = ref.current?.closest("dialog");
    /* Only once it is really out of sight: in development React also runs this straight after opening. */
    return () => { setTimeout(() => { if (d?.open && !d.getClientRects().length) d.close(); }); };
  }, []);
  return <span ref={ref} hidden />;
}
export const Sheet = ({ children, ...rest }: ComponentProps<typeof KitSheet>) => <KitSheet {...rest}><CloseOnLeave />{children}</KitSheet>;
export const Confirm = ({ children, ...rest }: ComponentProps<typeof KitConfirm>) => <KitConfirm {...rest}><CloseOnLeave />{children}</KitConfirm>;

export const Photo = ({ src, alt = "", className }: { src: string; alt?: string; className?: string }) => <img src={photoSrc(src)} alt={alt} className={className} />;

export const Group = ({ title, note, action, children }: { title: ReactNode; note?: ReactNode; action?: ReactNode; children: ReactNode }) => {
  const id = useId();
  return <section className="sell-group" aria-labelledby={id}><div className="k-card-head"><h2 id={id}>{title}</h2>{action}{note && <p>{note}</p>}</div>{children}</section>;
};
export const Split = ({ children, aside, even }: { children: ReactNode; aside: ReactNode; even?: boolean }) => <div className={`sell-split${even ? " even" : ""}`}><div className="sell-stack">{children}</div><aside className="sell-stack">{aside}</aside></div>;

/* ---------- Inputs ---------- */
export function Stepper({ label, value, onChange, min = 0, max = 999, say }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; say?: (n: number) => string }) {
  const id = useId();
  return (
    <div className="sell-step" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <button type="button" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus aria-hidden /></button>
      <output aria-live="polite">{say ? say(value) : value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus aria-hidden /></button>
    </div>
  );
}
type NumberProps = { label: string; hint?: ReactNode; error?: string; value: number; onChange: (n: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">;
/** Whole numbers only. Shows thousands separators when you're not typing in it. Taking them out loses what was selected, so it's selected again: typing replaces the number. */
export function NumberField({ value, onChange, ...rest }: NumberProps) {
  const [on, setOn] = useState(false);
  return <Field {...rest} inputMode="numeric" value={value ? (on ? String(value) : value.toLocaleString("en-GB")) : ""} onFocus={({ currentTarget: field }) => { setOn(true); requestAnimationFrame(() => field.select()); }} onBlur={() => setOn(false)} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 11)))} />;
}
export const MoneyField = ({ label, code, ...rest }: NumberProps & { code: string }) => <NumberField label={`${label} (${sign(code)})`} placeholder="0" {...rest} />;

/** Short things you type one at a time: what's included, zones, start times. */
export function Words({ label, hint, items, onChange, placeholder, ideas = [], type = "text" }: { label: string; hint?: string; items: string[]; onChange: (items: string[]) => void; placeholder?: string; ideas?: string[]; type?: "text" | "time" }) {
  const [text, setText] = useState("");
  const add = (word: string) => { const w = word.trim(); if (w && !items.includes(w)) onChange(type === "time" ? [...items, w].sort() : [...items, w]); setText(""); };
  const left = ideas.filter((i) => !items.includes(i));
  // Something typed but not added still counts: it goes in as the next button is pressed, or when the field is left.
  const latest = useRef(add);
  useEffect(() => { latest.current = add; });
  const keep = (e: FocusEvent<HTMLInputElement>) => {
    const field = e.currentTarget, to = e.relatedTarget;
    if (!field.value.trim()) return;
    if (to instanceof HTMLButtonElement) to.addEventListener("click", () => flushSync(() => latest.current(field.value)), { once: true, capture: true });
    else latest.current(field.value);
  };
  return (
    <div className="sell-words">
      <div className="sell-add">
        <Field label={label} hint={hint} type={type} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={keep} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(text); } }} />
        <Btn kind="soft" onClick={() => add(text)} disabled={!text.trim()}>Add</Btn>
      </div>
      {items.length > 0 && <ul>{items.map((i) => <li key={i}>{i}<button type="button" aria-label={`Remove ${i}`} onClick={() => onChange(items.filter((x) => x !== i))}><X aria-hidden /></button></li>)}</ul>}
      {left.length > 0 && <div className="k-bar" role="group" aria-label={`Ideas for ${label.toLowerCase()}`}>{left.slice(0, 6).map((i) => <button key={i} type="button" className="k-pill sell-idea" onClick={() => add(i)}><Plus aria-hidden />{i}</button>)}</div>}
    </div>
  );
}

/** A list you build one thing at a time: rooms, dishes, stops, vehicles. Opens a sheet to add or edit. */
export function ItemList<T extends { id: string }>({ items, onChange, noun, make, row, fields, missing, img }: {
  items: T[]; onChange: (items: T[]) => void; noun: string; make: () => Omit<T, "id">; row: (item: T) => { title: string; note?: string; end?: ReactNode };
  fields: (item: T, set: (change: Partial<T>) => void) => ReactNode; /** What's stopping it being saved, if anything. */ missing: (item: T) => string | null; img?: (item: T) => string | undefined;
}) {
  const [open, setOpen] = useState<T | null>(null);
  const [tried, setTried] = useState(false);
  const isNew = open && !items.some((i) => i.id === open.id), wrong = open && missing(open);
  const close = () => { setOpen(null); setTried(false); };
  const save = () => {
    if (!open) return;
    if (wrong) return setTried(true);
    onChange(isNew ? [...items, open] : items.map((i) => (i.id === open.id ? open : i)));
    close();
  };
  const remove = (item: T) => { onChange(items.filter((i) => i.id !== item.id)); toast(`${row(item).title} removed`, { label: "Undo", run: () => onChange(items) }); };
  return (
    <div className="sell-items">
      {items.length > 0 && <ul>{items.map((item) => {
        const r = row(item), src = img?.(item);
        return (
          <li key={item.id}>
            {src && <Photo src={src} className="k-thumb" />}
            <span><b>{r.title}</b>{r.note && <small>{r.note}</small>}</span>
            {r.end && <span className="end">{r.end}</span>}
            <button type="button" className="sell-icon" aria-label={`Edit ${r.title}`} onClick={() => setOpen(item)}><Pencil aria-hidden /></button>
            <button type="button" className="sell-icon" aria-label={`Remove ${r.title}`} onClick={() => remove(item)}><Trash2 aria-hidden /></button>
          </li>
        );
      })}</ul>}
      <Btn kind={items.length ? "soft" : "fill"} onClick={() => setOpen({ ...make(), id: uid() } as T)}><Plus aria-hidden className="size-5" />Add {/^(?!uni)[aeiou]/i.test(noun) ? "an" : "a"} {noun}</Btn>
      <Sheet open={!!open} onClose={close} title={isNew ? `Add ${/^(?!uni)[aeiou]/i.test(noun) ? "an" : "a"} ${noun}` : `Edit ${noun}`} actions={<><Btn onClick={save}>{isNew ? `Add ${noun}` : "Save changes"}</Btn><Btn kind="soft" onClick={close}>Cancel</Btn></>}>
        {open && <div className="k-form">{fields(open, (change) => setOpen({ ...open, ...change }))}{tried && wrong && <Notice tone="bad" title={wrong} alert />}</div>}
      </Sheet>
    </div>
  );
}

/** Text to take somewhere else: a link, a widget, a key. */
export function CopyBox({ label, text, tall }: { label: string; text: string; tall?: boolean }) {
  const [done, setDone] = useState(false);
  const id = useId();
  const go = async () => {
    if (await copy(text)) { setDone(true); toast("Copied"); setTimeout(() => setDone(false), 2000); }
    else toast("Select the text and copy it by hand. Your browser blocked the button.");
  };
  return (
    <div className="sell-copy" data-tall={tall ? "" : undefined}>
      <span id={id} className="k-legend">{label}</span>
      <div>{tall ? <pre tabIndex={0} aria-labelledby={id}><code>{text}</code></pre> : <input readOnly aria-labelledby={id} value={text} onFocus={(e) => e.target.select()} />}<Btn kind="soft" small onClick={go}>{done ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}{done ? "Copied" : "Copy"}</Btn></div>
    </div>
  );
}
/** How much of a list is done, as a bar. */
export const Progress = ({ done, of, label }: { done: number; of: number; label: string }) => <div className="sell-progress" role="progressbar" aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={of}><i style={{ transform: `scaleX(${of ? done / of : 0})` }} /></div>;

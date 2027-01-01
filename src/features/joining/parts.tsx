"use client";
/* Pieces shared by joining, claiming, importing and the account pages. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, ChevronDown, Search } from "lucide-react";
import { Sheet } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { ThemeButton } from "@/kit/ThemeButton";
import { COUNTRIES, countryOf, photoOf, said, TYPES, typeOf, type TypeId } from "./data";
import type { Draft, StepId } from "./draft";
import { STEP_NAME } from "./draft";
import "./join.css";

/** When the address changes but the page component doesn't, start at the top with the new heading focused. */
export function useFreshPage(key: string) {
  const shown = useRef(key);
  useEffect(() => {
    if (shown.current === key) return;
    shown.current = key;
    scrollTo(0, 0);
    // Leave the cursor alone if the new step has put it in a field, such as the box for a code.
    if (document.activeElement?.closest("main :is(input, textarea, select)")) return;
    // Next keeps the last few pages in the document, hidden, so find the heading that shows.
    [...document.querySelectorAll<HTMLElement>("main h1")].find((h) => h.getClientRects().length)?.focus({ preventScroll: true });
  }, [key]);
}

/** A photo that fills its box. */
/** A business's own photo comes from wherever uploads are kept, so only ours are resized here. */
export const Photo = ({ src, focus, sizes = "100vw", eager }: { src: string; focus?: string; sizes?: string; eager?: boolean }) => <Image src={src} alt="" fill sizes={sizes} unoptimized={/^https?:/.test(src)} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} style={{ objectFit: "cover", objectPosition: focus }} />;

/** The bar across the top of every page outside the portal. `over` sits on a photo. */
export const JoinTop = ({ over, children }: { over?: boolean; children?: ReactNode }) => (
  <header className={`j-top ${over ? "over" : ""}`}>
    <KitLink to="/join" className="j-logo"><Image src="/brand/brdrs.png" alt="BRDRS for business" width={90} height={42} className="brand-img" loading="eager" /></KitLink>
    <div>{children}<ThemeButton /></div>
  </header>
);

/** Counts down, because what people want to know is how much is left. */
export function Progress({ at, steps }: { at: StepId; steps: StepId[] }) {
  const i = steps.indexOf(at), left = steps.length - i - 1;
  return (
    <div className="j-prog">
      <ol aria-hidden>{steps.map((s, n) => <li key={s} data-done={n < i ? "" : undefined} data-now={n === i ? "" : undefined} />)}</ol>
      <p><b>{STEP_NAME[at]}</b><span>{left ? `${left} to go after this` : "Last one"}</span></p>
    </div>
  );
}

export const Tick = ({ on, onChange, error, id, children }: { on: boolean; onChange: (on: boolean) => void; error?: string; id: string; children: ReactNode }) => (
  <div className="k-field" data-bad={error ? "" : undefined}>
    <label className="k-opt j-tick" htmlFor={id}><input id={id} type="checkbox" checked={on} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden><Check /></i><span>{children}</span></label>
    {error && <span className="err" id={`${id}-e`}>{error}</span>}
  </div>
);

/** What a traveller will see, filling in as the owner types. */
export function ListingPreview({ draft, eager }: { draft: Draft; eager?: boolean }) {
  const type = typeOf(draft.type), country = countryOf(draft.country);
  return (
    <figure className="j-card">
      <Photo src={photoOf(draft.type, draft.country)} focus={type.focus} sizes="(max-width: 900px) 100vw, 480px" eager={eager} />
      <figcaption>
        <b className={draft.name ? "" : "faint"}>{draft.name || "Your business name"}</b>
        <span>{draft.line || `“${type.line}”`}</span>
        <small>{[draft.city || country.city, country.name].join(", ")}</small>
      </figcaption>
    </figure>
  );
}

/* ---------- Writing the answer as a sentence ---------- */
interface Opt { id: string; name: string; note?: string; img?: string; group?: string }
const PLACES: Opt[] = COUNTRIES.map((c) => ({ id: c.code, name: c.name, group: c.group }));
const KINDS: Opt[] = TYPES.map((t) => ({ id: t.id, name: t.name, note: t.note, img: t.img }));

export function Chooser({ open, onClose, title, note, items, value, onPick, after }: { open: boolean; onClose: () => void; title: string; note?: string; items: Opt[]; value: string; onPick: (id: string) => void; after?: ReactNode }) {
  const [q, setQ] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const found = items.filter((o) => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [...new Set(found.map((o) => o.group ?? ""))];
  const choose = (id: string) => { onPick(id); setQ(""); onClose(); };
  return (
    <Sheet open={open} onClose={() => { setQ(""); onClose(); }} title={title}>
      {note && <p className="k-soft -mt-2 mb-5 leading-relaxed">{note}</p>}
      {items.length > 12 && <div className="k-find mb-4 max-w-none!"><Search aria-hidden /><input type="search" aria-label="Find a country" placeholder="Find a country" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && found.length === 1) choose(found[0].id); }} /></div>}
      <div ref={list} className="j-choose">
        {groups.map((g) => (
          <div key={g} role="group" aria-label={g || title}>
            {g && <p>{g}</p>}
            {found.filter((o) => (o.group ?? "") === g).map((o) => (
              <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => choose(o.id)}>
                {o.img && <span className="pic"><Image src={o.img} alt="" width={56} height={56} /></span>}
                <span><b>{o.name}</b>{o.note && <small>{o.note}</small>}</span>{o.id === value && <Check aria-hidden />}
              </button>
            ))}
          </div>
        ))}
        {!found.length && <p>We don&apos;t recognise that one. Check the spelling, or see below.</p>}
      </div>
      {after}
    </Sheet>
  );
}

/** "I run a hotel in Nigeria": the first two questions, as one line. */
export function Sentence({ type, country, onType, onCountry, elsewhere, lead = "I run" }: { type: TypeId; country: string; onType: (t: TypeId) => void; onCountry: (c: string) => void; elsewhere?: ReactNode; lead?: string }) {
  const [open, setOpen] = useState<"type" | "country" | null>(null);
  const place = said(country);
  return (
    <>
      <h1 className="j-say" tabIndex={-1}>
        {lead}{" "}<button type="button" className="j-word" aria-haspopup="dialog" aria-label={`What you run: ${typeOf(type).say}`} onClick={() => setOpen("type")}><span key={type}>{typeOf(type).say}</span><ChevronDown aria-hidden /></button>{" "}
        in{" "}<button type="button" className={`j-word ${place.length > 12 ? "long" : ""}`} aria-haspopup="dialog" aria-label={`Where it's based: ${place}`} onClick={() => setOpen("country")}><span key={country}>{place}</span><ChevronDown aria-hidden /></button>
      </h1>
      <Chooser open={open === "type"} onClose={() => setOpen(null)} title="What do you run?" note="Pick the closest. If you do more than one, start with the main one and add the rest later." items={KINDS} value={type} onPick={(id) => onType(id as TypeId)} />
      <Chooser open={open === "country"} onClose={() => setOpen(null)} title="Where is it based?" note="The country the business is registered in, even if you live somewhere else. It decides how you get paid." items={PLACES} value={country} onPick={onCountry} after={elsewhere} />
    </>
  );
}

"use client";
import { useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FileCheck2, ImagePlus, Sparkles, Star, Trash2 } from "lucide-react";
import { AddressMap } from "@/components/listing/address-map";
import { useKitGo } from "@/kit/go";
import { Btn, Field, Notice, PickOne, Pills, Select, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { COUNTRIES, countryOf, sign, TODAY, uid } from "../../lib";
import { shrink } from "../../photos";
import { Photo } from "../../ui";
import { DOCS, fromPrice, KINDS, kindName, placeOf, POLICIES, policyOf, problems, quality, type Listing, type PolicyId } from "../model";
import { saveListing } from "../store";
import { TravellerView } from "../Traveller";

export interface StepProps { l: Listing; set: (change: Partial<Listing>) => void; step: string; open: (step: string) => void }

export const Ask = ({ title, children }: { title: string; children?: ReactNode }) => <header className="sell-ask"><h1 tabIndex={-1}>{title}</h1>{children && <p>{children}</p>}</header>;
export const Part = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => <fieldset className="sell-part"><legend>{title}</legend>{note && <p>{note}</p>}{children}</fieldset>;

/* ---------- Where it is ---------- */
/** The country also sets the currency, so changing it after the prices are in says so. */
export function CountryCity({ l, set }: Pick<StepProps, "l" | "set">) {
  const country = countryOf(l.country), [was] = useState(country.code), priced = fromPrice(l) !== null;
  return (
    <>
      <div className="k-two items-start">
        <Select label="Country" value={l.country} onChange={(e) => { const c = countryOf(e.target.value); set({ country: c.name, city: c.cities[0].name, at: null, zones: [], seasons: [] }); }}>{COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}</Select>
        <Select label="City" value={l.city} onChange={(e) => set({ city: e.target.value, at: null })}>{country.cities.map((c) => <option key={c.name}>{c.name}</option>)}</Select>
      </div>
      {priced && was !== country.code && <Notice tone="warn" title={`Your prices are now in ${sign(country.code)}`}>The numbers haven’t changed, only the currency. Check each price before you send this.</Notice>}
    </>
  );
}
export function PlaceFields({ l, set, addressLabel = "Street address", addressHint }: Pick<StepProps, "l" | "set"> & { addressLabel?: string; addressHint?: string }) {
  return (
    <>
      <CountryCity l={l} set={set} />
      <div className="k-two items-start">
        <Field label="Area" value={l.area} placeholder="Ikoyi" onChange={(e) => set({ area: e.target.value })} />
        <Field label={addressLabel} value={l.address} hint={addressHint} autoComplete="street-address" onChange={(e) => set({ address: e.target.value })} />
      </div>
      <MapPin l={l} set={set} />
    </>
  );
}
export function MapPin({ l, set }: Pick<StepProps, "l" | "set">) {
  const country = countryOf(l.country), city = country.cities.find((c) => c.name === l.city) ?? country.cities[0];
  const nudge = (lat: number, lng: number) => l.at && set({ at: [l.at[0] + lat, l.at[1] + lng] });
  if (!l.at) return <button type="button" className="k-drop w-full" onClick={() => set({ at: city.at })}><b>Put the pin on the map</b><span>We’ll start you in {city.name}. Drag it to the front door.</span></button>;
  return (
    <div className="sell-map">
      <AddressMap position={{ lat: l.at[0], lng: l.at[1] }} city={l.city} label={l.name || "Your place"} moving onMove={(p) => set({ at: [p.lat, p.lng] })} />
      <div className="nudge" role="group" aria-label="Move the pin">
        {([["Move the pin up", ArrowUp, 0.0004, 0], ["Move the pin down", ArrowDown, -0.0004, 0], ["Move the pin left", ArrowLeft, 0, -0.0004], ["Move the pin right", ArrowRight, 0, 0.0004]] as const).map(([say, Glyph, a, b]) => <button key={say} type="button" className="sell-icon" aria-label={say} onClick={() => nudge(a, b)}><Glyph aria-hidden /></button>)}
        <span>Drag the pin, tap the map or use the arrows.</span>
      </div>
    </div>
  );
}

/* ---------- Cancellation ---------- */
export function PolicyPicker({ value, onPick, shop }: { value: PolicyId | ""; onPick: (id: PolicyId) => void; /** Orders are collected, not booked. */ shop?: boolean }) {
  const picked = policyOf(value);
  return (
    <div className="k-form">
      <PickOne label="Cancellation policy" value={value || null} onPick={onPick} items={POLICIES.map((p) => ({ id: p.id, title: p.name, note: shop && p.id === "none" ? "Every sale is final." : p.line }))} />
      {picked && <div className="sell-refund" aria-live="polite"><b>{shop ? "If someone changes their mind" : "If a guest cancels"}</b><ol>{picked.steps.map((s) => <li key={s.when}><b>{s.back}</b><span>{shop ? s.when.replace("before", "before they collect it").replace("booking", "buying") : s.when}</span></li>)}</ol></div>}
    </div>
  );
}

/* ---------- Photos ---------- */
export function PhotosStep({ l, set, video }: Pick<StepProps, "l" | "set"> & { video?: boolean }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState<string[]>([]), [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const min = KINDS[l.kind].minPhotos, small = l.photos.filter((p) => p.width < 1000).length;
  async function add(files: File[]) {
    setBusy(true);
    const bad: string[] = [], good: Listing["photos"] = [];
    for (const f of files) {
      try { good.push({ id: uid(), ...(await shrink(f)) }); } catch { bad.push(f.name); }
    }
    set({ photos: [...l.photos, ...good] });
    setFailed(bad);
    setBusy(false);
  }
  const move = (i: number, to: number) => { const next = [...l.photos], [p] = next.splice(i, 1); next.splice(to, 0, p); set({ photos: next }); };
  const drop = (id: string) => { const before = l.photos; set({ photos: before.filter((p) => p.id !== id) }); toast("Photo removed", { label: "Undo", run: () => set({ photos: before }) }); };
  return (
    <>
      <div className="sell-photos">
        {l.photos.map((p, i) => (
          <figure key={p.id}>
            <Photo src={p.src} alt={`Photo ${i + 1}`} />
            {i === 0 && <figcaption>Cover</figcaption>}
            {p.width < 1000 && <figcaption data-warn>Small, may look blurry</figcaption>}
            <div>
              {i > 0 && <button type="button" aria-label={`Make photo ${i + 1} the cover`} title="Make this the cover" onClick={() => move(i, 0)}><Star aria-hidden /></button>}
              {i > 0 && <button type="button" aria-label={`Move photo ${i + 1} earlier`} title="Move earlier" onClick={() => move(i, i - 1)}><ArrowLeft aria-hidden /></button>}
              {i < l.photos.length - 1 && <button type="button" aria-label={`Move photo ${i + 1} later`} title="Move later" onClick={() => move(i, i + 1)}><ArrowRight aria-hidden /></button>}
              <button type="button" aria-label={`Remove photo ${i + 1}`} title="Remove" onClick={() => drop(p.id)}><Trash2 aria-hidden /></button>
            </div>
          </figure>
        ))}
        <button type="button" className="add" data-over={over ? "" : undefined} aria-busy={busy} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
          <ImagePlus aria-hidden /><b>{busy ? "Adding…" : l.photos.length ? "Add more" : "Add photos"}</b><span>{l.photos.length < min ? `${min - l.photos.length} more needed` : "Drop them here, or choose files"}</span>
        </button>
        <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
      {failed.length > 0 && <Notice tone="bad" alert title={`We couldn’t open ${failed.join(", ")}`}>Use JPG, PNG or WebP photos.</Notice>}
      {small > 0 && <Notice tone="warn" title={small === 1 ? "One photo is small" : `${small} photos are small`}>Use the original from your phone or camera if you can. Screenshots and downloads often look blurry.</Notice>}
      {video && (
        <Part title="Short video" note="Optional. Up to 30 seconds, with the best bit first. It plays without sound.">
          {l.video ? <div className="sell-file"><FileCheck2 aria-hidden /><b>{l.video}</b><Btn kind="soft" small onClick={() => set({ video: "" })}>Remove</Btn></div>
            : <label className="k-drop"><b>Choose a video</b><span>MP4 or MOV</span><input type="file" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) set({ video: f.name }); }} /></label>}
        </Part>
      )}
    </>
  );
}

/* ---------- Papers ---------- */
/** TODO(backend): upload to private storage. Here only the file's name is kept. */
export function DocRow({ l, set, id }: Pick<StepProps, "l" | "set"> & { id: keyof typeof DOCS }) {
  const doc = DOCS[id], file = l.documents[id];
  return (
    <div className="sell-doc">
      <div><b>{doc.name}</b><small>{file || doc.note}</small></div>
      <label className={`k-btn sm ${file ? "soft" : "ghost"}`}>{file ? "Replace" : "Upload"}<input type="file" accept=".pdf,image/*" className="sr-only" aria-label={`${file ? "Replace" : "Upload"} ${doc.name.toLowerCase()}`} onChange={(e) => { const f = e.target.files?.[0]; if (f) { set({ documents: { ...l.documents, [id]: f.name } }); toast(`${doc.name} added`); } }} /></label>
    </div>
  );
}

/* ---------- Writing helper ---------- */
type Tone = "warm" | "playful" | "short";
/** TODO(backend): call the writing service. This is a scripted sample that only rearranges what the vendor typed. */
function draft(l: Listing, special: string, tone: Tone) {
  const what = kindName(l).toLowerCase(), where = placeOf(l) || l.city, thing = special.trim().replace(/\.$/, "") || (l.kind === "stay" ? "quiet rooms and a proper breakfast" : "good people and a plan that runs on time");
  const line = thing.charAt(0).toUpperCase() + thing.slice(1);
  return {
    warm: `${line}. That is what people remember about this ${what} in ${where}. Come as you are, tell us what you need, and we will take care of the rest.`,
    playful: `Come for ${thing}. Stay because you lost track of time. This is the ${what} in ${where} you will send your friends to when they ask where you were.`,
    short: `${line}. A ${what} in ${where}, run by people who live here.`,
  }[tone];
}
export function Writer({ l, onUse }: { l: Listing; onUse: (text: string) => void }) {
  const [open, setOpen] = useState(false), [special, setSpecial] = useState(""), [tone, setTone] = useState<Tone>("warm"), [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const write = (t: Tone) => { setTone(t); setBusy(true); setTimeout(() => { setText(draft(l, special, t)); setBusy(false); }, 800); };
  if (!open) return <Btn kind="soft" small className="justify-self-start" onClick={() => setOpen(true)}><Sparkles aria-hidden className="size-4" />Help me write it</Btn>;
  return (
    <div className="sell-writer">
      <Field label="What do guests always mention?" placeholder="The rooftop, the breakfast, how the host picks you up" value={special} onChange={(e) => setSpecial(e.target.value)} />
      <Pills label="How it should sound" value={text || busy ? tone : ("" as Tone)} onPick={write} items={[{ id: "warm", name: "Warm" }, { id: "playful", name: "Playful" }, { id: "short", name: "Short and plain" }]} />
      <div aria-live="polite">{busy ? <p className="k-soft">Writing…</p> : text && <><p className="out">{text}</p><p className="k-soft mt-2 text-sm">A suggestion. Check it’s true before you use it.</p><div className="k-acts mt-4"><Btn small onClick={() => { onUse(text); setOpen(false); }}>Use this</Btn><Btn small kind="soft" onClick={() => setOpen(false)}>Close</Btn></div></>}</div>
    </div>
  );
}
export const About = ({ l, set, label = "Description", hint = "Two or three sentences. Say what it feels like to be there." }: Pick<StepProps, "l" | "set"> & { label?: string; hint?: string }) => <><TextArea label={label} hint={`${hint} ${l.about.length} characters.`} value={l.about} maxLength={900} onChange={(e) => set({ about: e.target.value })} /><Writer l={l} onUse={(about) => set({ about })} /></>;

/* ---------- Preview and send ---------- */
export function ReviewStep({ l, open }: StepProps) {
  const go = useKitGo(), wrong = problems(l), better = quality(l).filter((q) => !q.done && q.id !== "ready");
  const [busy, setBusy] = useState(false);
  const live = l.status === "live";
  // A live listing stays live while its changes are checked.
  const send = () => { setBusy(true); setTimeout(() => { saveListing(l.id, { status: live ? "live" : "checking", sentOn: TODAY, changes: [] }); go(`/listings/sent?id=${l.id}`); }, 700); };
  return (
    <>
      <Ask title={wrong.length ? "Nearly there" : live ? "Happy with your changes?" : "Ready when you are"}>{wrong.length ? "Fix these first, then send it to us. Everything you’ve done is saved." : live ? "Your listing stays live as it is while we check them." : "Have one last look. We check every listing before travellers can see it, and tell you if anything needs changing."}</Ask>
      {wrong.length > 0 && <ul className="sell-fix">{wrong.map((p) => <li key={p.step + p.text}><button type="button" onClick={() => open(p.step)}><span><b>{p.text}</b><small>{p.stepName}</small></span><em>Fix it</em></button></li>)}</ul>}
      {!wrong.length && <div className="k-acts"><Btn busy={busy} onClick={send}>{busy ? "Sending…" : live ? "Send changes for checking" : "Send for checking"}</Btn><Btn kind="soft" to={`/listings/preview?id=${l.id}`}>See the full page</Btn></div>}
      {better.length > 0 && <Part title="Not needed, but it helps" note={wrong.length ? undefined : "You can send it now and do these later."}><ul className="sell-fix quiet">{better.map((q) => <li key={q.id}><button type="button" onClick={() => open(q.step)}><span><b>{q.title}</b><small>{q.note}</small></span><em>Add</em></button></li>)}</ul></Part>}
      <div className="sell-wide"><TravellerView l={l} /></div>
    </>
  );
}

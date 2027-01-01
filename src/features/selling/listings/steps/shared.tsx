"use client";
import { useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FileCheck2, ImagePlus, Sparkles, Star, Trash2 } from "lucide-react";
import { AddressMap } from "@/components/listing/address-map";
import { useKitGo } from "@/kit/go";
import { Btn, Field, FormAlert, Notice, PickOne, Pills, Select, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { signedLinkRefresh } from "@/lib/api/files";
import { useListingActions, useWholeListing } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { uploadPrivateFile } from "@/lib/upload";
import { COUNTRIES, countryOf, sign, TODAY, uid } from "../../lib";
import { shrink } from "../../photos";
import { Photo } from "../../ui";
import { inTurn } from "../edits";
import { changesLeft, DOCS, fromPrice, isOut, KINDS, kindName, placeOf, POLICIES, policyOf, problems, quality, type Listing, type PolicyId } from "../model";
import { useEditListing } from "../store";
import { TravellerView } from "../Traveller";
import { LivePhotos, Video } from "./photos";

export interface StepProps {
  l: Listing; step: string; open: (step: string) => void;
  /** `later` is for prices being typed: on a live listing they wait for `saveNow`, or half a price would go on sale. */
  set: (change: Partial<Listing>, later?: boolean) => void;
  saveNow: () => Promise<boolean>;
}
/** Saves what was typed once the box is left. Looking at another window isn't leaving it. */
export const onLeave = (saveNow: StepProps["saveNow"]) => ({ onBlur: () => { if (document.hasFocus()) void saveNow(); } });

export const Ask = ({ title, children }: { title: string; children?: ReactNode }) => <header className="sell-ask"><h1 tabIndex={-1}>{title}</h1>{children && <p>{children}</p>}</header>;
export const Part = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => <fieldset className="sell-part"><legend>{title}</legend>{note && <p>{note}</p>}{children}</fieldset>;

/* ---------- Where it is ---------- */
/** Countries with both kinds of night out, so the business says which one it's for. */
const EITHER = ["GBP", "USD", "CAD"];
/** The country also sets the currency, so changing it after the prices are in says so. */
export function CountryCity({ l, set }: Pick<StepProps, "l" | "set">) {
  const country = countryOf(l.country), [was] = useState(country.code), [had] = useState(fromPrice(l) !== null), priced = fromPrice(l) !== null, fixed = LIVE && isOut(l);
  const cities = LIVE && l.city && !country.cities.some((c) => c.name === l.city) ? [...country.cities, { name: l.city }] : country.cities;
  return (
    <>
      <div className="k-two items-start">
        <Select label="Country" value={l.country} disabled={fixed} hint={fixed ? "This can’t change once it’s live. Make a new listing for another country." : undefined} onChange={(e) => { const c = countryOf(e.target.value); set({ country: c.name, city: c.cities[0].name, at: null, zones: [], seasons: [] }); }}>{COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}</Select>
        <Select label="City" value={l.city} onChange={(e) => set({ city: e.target.value, at: null })}>{LIVE && !l.city && <option value="">Choose a city</option>}{cities.map((c) => <option key={c.name}>{c.name}</option>)}</Select>
      </div>
      {LIVE && !fixed && EITHER.includes(country.code) && <Part title="Where travellers should find it"><PickOne label="Where travellers should find it" value={l.world ?? null} onPick={(world) => set({ world })} items={[{ id: "DETTY", title: "Detty", note: "For people into African parties, food and culture" }, { id: "MASH_UP", title: "Mash Up", note: "For people into Carnival and the Caribbean" }]} /></Part>}
      {LIVE && had && was !== country.code && <Notice tone="warn" title={`Set your prices again, now in ${sign(country.code)}`}>The old ones were in {sign(was)}, so we’ve cleared them.</Notice>}
      {!LIVE && priced && was !== country.code && <Notice tone="warn" title={`Your prices are now in ${sign(country.code)}`}>The numbers haven’t changed, only the currency. Check each price before you send this.</Notice>}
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
export const PhotosStep = (p: Pick<StepProps, "l" | "set"> & { video?: boolean }) => (LIVE ? <><LivePhotos l={p.l} set={p.set} />{p.video && <Part title="Short video" note="Optional. Up to 30 seconds, with the best bit first. It plays without sound."><Video l={p.l} set={p.set} /></Part>}</> : <DemoPhotos {...p} />);
function DemoPhotos({ l, set, video }: Pick<StepProps, "l" | "set"> & { video?: boolean }) {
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
export const DocRow = (p: Pick<StepProps, "l" | "set"> & { id: keyof typeof DOCS }) => (LIVE ? <LiveDoc l={p.l} id={p.id} /> : <DemoDoc {...p} />);
const PAPERS = ["application/pdf", "image/png", "image/jpeg"], MOST = 10 * 1024 * 1024;
/** Goes to private storage. The link to open it lasts a few minutes, so it's asked for again while this is on screen. */
function LiveDoc({ l, id }: Pick<StepProps, "l"> & { id: keyof typeof DOCS }) {
  const doc = DOCS[id], paper = l.facts?.papers[id], { addPaper } = useListingActions(), { busy, error, run } = useSaving(), [wrong, setWrong] = useState("");
  useWholeListing(l.id, signedLinkRefresh);
  const add = async (f: File) => {
    if (!PAPERS.includes(f.type) || f.size > MOST) return setWrong(`${f.name} won’t work. Use a PDF, PNG or JPEG of 10 MB or less.`);
    setWrong("");
    await run(async () => { const objectKey = await uploadPrivateFile(f, { folder: "vendorDocuments" }); await inTurn(l.id, () => addPaper(l.id, id, { name: f.name, objectKey, sizeBytes: f.size })); }, `${doc.name} added`);
  };
  return (
    <div className="sell-doc">
      <div><b>{doc.name}</b><small>{paper ? (paper.url ? <a className="k-link" href={paper.url} target="_blank" rel="noreferrer">{paper.name}</a> : paper.name) : doc.note}</small>{(wrong || error) && <small role="alert" className="block font-semibold text-(--bad)!">{wrong || error}</small>}</div>
      <label className={`k-btn sm ${paper ? "soft" : "ghost"}`} aria-busy={busy || undefined}>{busy ? "Uploading…" : paper ? "Replace" : "Upload"}<input type="file" accept={PAPERS.join(",")} className="sr-only" disabled={busy} aria-label={`${paper ? "Replace" : "Upload"} ${doc.name.toLowerCase()}`} onChange={(e) => { const f = e.target.files?.[0]; if (f) void add(f); e.target.value = ""; }} /></label>
    </div>
  );
}
function DemoDoc({ l, set, id }: Pick<StepProps, "l" | "set"> & { id: keyof typeof DOCS }) {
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
/** TODO(backend): call the writing service. This is a scripted sample that only rearranges what the vendor typed, so it's only in the demo. */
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
export const About = ({ l, set, label = "Description", hint = "Two or three sentences. Say what it feels like to be there." }: Pick<StepProps, "l" | "set"> & { label?: string; hint?: string }) => <><TextArea label={label} hint={`${hint} ${l.about.length} characters.`} value={l.about} maxLength={900} onChange={(e) => set({ about: e.target.value })} />{!LIVE && <Writer l={l} onUse={(about) => set({ about })} />}</>;

/* ---------- Preview and send ---------- */
export function ReviewStep({ l, open, saveNow }: StepProps) {
  const go = useKitGo(), wrong = problems(l), better = quality(l).filter((q) => !q.done && q.id !== "ready");
  const [busy, setBusy] = useState(false), { save } = useEditListing(l.id), { submit } = useListingActions(), { busy: sending, error, run } = useSaving();
  const live = LIVE ? isOut(l) : l.status === "live", left = LIVE ? changesLeft(l) : 0;
  const sent = LIVE && (l.status === "checking" || !!l.facts?.waiting?.sent), nothing = LIVE && live && !l.facts?.waiting;
  // A live listing stays live while its changes are checked.
  const send = async () => {
    if (LIVE) { if (await saveNow() && await run(() => inTurn(l.id, () => submit(l.id)))) go(`/listings/sent?id=${l.id}`); return; }
    setBusy(true);
    setTimeout(() => { void save({ status: live ? "live" : "checking", sentOn: TODAY, changes: [] }); go(`/listings/sent?id=${l.id}`); }, 700);
  };
  return (
    <>
      {sent && !wrong.length ? <Ask title={live ? "Your changes are being checked" : "It’s with us now"}>{live ? "Travellers see the version from before until we’re done. Anything else you change is checked with it." : "You can keep editing. We look at whatever is here when we get to it."}</Ask>
      : nothing && !wrong.length ? <Ask title="Everything is up to date">Nothing here needs checking. Prices, rooms, rules and dates change for travellers as soon as you save them.</Ask>
      : <Ask title={wrong.length ? "Nearly there" : live ? "Happy with your changes?" : "Ready when you are"}>{wrong.length ? "Fix these first, then send it to us. Everything you’ve done is saved." : live ? "Your listing stays live as it is while we check them." : "Have one last look. We check every listing before travellers can see it, and tell you if anything needs changing."}</Ask>}
      <FormAlert message={wrong.length ? "" : error} />
      {left > 0 && !sent && !wrong.length && <Notice tone="warn" title="Mark each change as done first" actions={<Btn small kind="white" to={`/listings/changes?id=${l.id}`}>See the changes</Btn>}>We asked for {left === 1 ? "one thing" : `${left} things`} that {left === 1 ? "isn’t" : "aren’t"} ticked off yet.</Notice>}
      {wrong.length > 0 && <ul className="sell-fix">{wrong.map((p) => <li key={p.step + p.text}><button type="button" onClick={() => open(p.step)}><span><b>{p.text}</b><small>{p.stepName}</small></span><em>Fix it</em></button></li>)}</ul>}
      {!wrong.length && <div className="k-acts">{!sent && !nothing && !left && <Btn busy={busy || sending} onClick={send}>{busy || sending ? "Sending…" : live ? "Send changes for checking" : "Send for checking"}</Btn>}<Btn kind="soft" to={`/listings/preview?id=${l.id}`}>See the full page</Btn></div>}
      {better.length > 0 && <Part title="Not needed, but it helps" note={wrong.length ? undefined : "You can send it now and do these later."}><ul className="sell-fix quiet">{better.map((q) => <li key={q.id}><button type="button" onClick={() => open(q.step)}><span><b>{q.title}</b><small>{q.note}</small></span><em>Add</em></button></li>)}</ul></Part>}
      <div className="sell-wide"><TravellerView l={l} /></div>
    </>
  );
}

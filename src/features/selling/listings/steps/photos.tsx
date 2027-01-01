"use client";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, FileCheck2, ImagePlus, Pencil, Star, Trash2 } from "lucide-react";
import { Btn, Field, FormAlert, Notice } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useListingActions } from "@/lib/api/listings";
import { tap, useSaving } from "@/lib/saving";
import { uploadFile, UploadError } from "@/lib/upload";
import { forUpload } from "../../photos";
import { Confirm, Photo, Sheet } from "../../ui";
import { inTurn } from "../edits";
import { isOut, KINDS, type Listing, type Photo as Shot } from "../model";
import type { StepProps } from "./shared";

/** Photos and video on BRDRS. The demo keeps its own in shared.tsx. */
export function LivePhotos({ l, set }: Pick<StepProps, "l" | "set">) {
  const { addPhoto, notePhoto, removePhoto } = useListingActions(), { busy, error, run, clear } = useSaving(), wording = useSaving();
  const [doing, setDoing] = useState(""), [failed, setFailed] = useState<string[]>([]), [over, setOver] = useState(false);
  const [asked, setAsked] = useState<Shot | null>(null), [says, setSays] = useState<{ id: string; note: string } | null>(null), input = useRef<HTMLInputElement>(null);
  const min = KINDS[l.kind].minPhotos, small = l.photos.filter((p) => p.width > 0 && p.width < 1000).length, out = isOut(l);

  async function add(files: File[]) {
    if (busy || !files.length) return;
    setFailed([]);
    clear();
    for (const [i, f] of files.entries()) {
      setDoing(files.length > 1 ? `Adding ${i + 1} of ${files.length}` : "Adding…");
      const ready = await forUpload(f).catch(() => null);
      if (!ready) { setFailed((all) => [...all, f.name]); continue; }
      // One at a time and in order. If one doesn't go up, the ones before it are kept.
      if (!(await run(async () => { const url = await uploadFile(ready.file, { folder: "vendorMedia" }); await inTurn(l.id, () => addPhoto(l.id, { url, width: ready.width })); }))) break;
    }
    setDoing("");
  }
  const move = (i: number, to: number) => { const next = [...l.photos], [p] = next.splice(i, 1); next.splice(to, 0, p); set({ photos: next }); };
  async function drop(p: Shot) {
    setAsked(null);
    const before = l.photos;
    if (!(await tap(() => inTurn(l.id, () => removePhoto(l.id, p.id))))) return;
    // Putting it back on a live listing would send it to be checked again, so that one is asked about first instead.
    if (out) return toast("Photo removed");
    toast("Photo removed", { label: "Undo", run: () => void tap(async () => {
      const now = await inTurn(l.id, () => addPhoto(l.id, { url: p.src, note: p.note, ...(p.width && { width: p.width }) })), back = now.photos[now.photos.length - 1];
      set({ photos: before.map((x) => (x.id === p.id ? { ...x, id: back.id } : x)) });
    }) });
  }
  return (
    <>
      <div className="sell-photos max-sm:grid-cols-2!">
        {l.photos.map((p, i) => (
          <figure key={p.id}>
            <Photo src={p.src} alt={p.note || `Photo ${i + 1}`} />
            {i === 0 && <figcaption>Cover</figcaption>}
            {p.waiting && <figcaption>Not checked yet</figcaption>}
            {p.width > 0 && p.width < 1000 && <figcaption data-warn>May look blurry</figcaption>}
            <div className="max-w-[calc(100%-16px)] flex-wrap justify-end">
              {i > 0 && <button type="button" aria-label={`Make photo ${i + 1} the cover`} title="Make this the cover" onClick={() => move(i, 0)}><Star aria-hidden /></button>}
              {i > 0 && <button type="button" aria-label={`Move photo ${i + 1} earlier`} title="Move earlier" onClick={() => move(i, i - 1)}><ArrowLeft aria-hidden /></button>}
              {i < l.photos.length - 1 && <button type="button" aria-label={`Move photo ${i + 1} later`} title="Move later" onClick={() => move(i, i + 1)}><ArrowRight aria-hidden /></button>}
              <button type="button" aria-label={`Say what’s in photo ${i + 1}`} title="Say what’s in it" onClick={() => { wording.clear(); setSays({ id: p.id, note: p.note ?? "" }); }}><Pencil aria-hidden /></button>
              <button type="button" aria-label={`Remove photo ${i + 1}`} title="Remove" onClick={() => (out ? setAsked(p) : void drop(p))}><Trash2 aria-hidden /></button>
            </div>
          </figure>
        ))}
        <button type="button" className="add" data-over={over ? "" : undefined} aria-busy={!!doing} onClick={() => { if (!doing) input.current?.click(); }} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}>
          <ImagePlus aria-hidden /><b aria-live="polite">{doing || (l.photos.length ? "Add more" : "Add photos")}</b><span>{l.photos.length < min ? `${min - l.photos.length} more needed` : "Drop them here, or choose files"}</span>
        </button>
        <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
      <FormAlert message={error} />
      {failed.length > 0 && <Notice tone="bad" alert title={`We couldn’t open ${failed.join(", ")}`}>Use JPG, PNG or WebP photos.</Notice>}
      {small > 0 && <Notice tone="warn" title={small === 1 ? "One photo is small" : `${small} photos are small`}>Use the original from your phone or camera if you can. Screenshots and downloads often look blurry.</Notice>}
      <Confirm open={!!asked} onClose={() => setAsked(null)} title="Remove this photo?" action="Remove photo" danger onConfirm={() => { if (asked) void drop(asked); }}>Travellers stop seeing it straight away. If you add it again, we check it first.</Confirm>
      <Sheet open={!!says} onClose={() => setSays(null)} title="What’s in this photo?" actions={<><Btn busy={wording.busy} onClick={async () => { if (says && await wording.run(() => inTurn(l.id, () => notePhoto(l.id, says.id, says.note)), "Saved")) setSays(null); }}>Save</Btn><Btn kind="soft" onClick={() => setSays(null)}>Cancel</Btn></>}>
        {says && <div className="k-form"><Field label="In a few words" hint="Read out to people who can’t see it." placeholder="The pool at sunset, with four loungers" maxLength={200} value={says.note} onChange={(e) => setSays({ ...says, note: e.target.value })} /><FormAlert message={wording.error} /></div>}
      </Sheet>
    </>
  );
}

const BIGGEST = 50 * 1024 * 1024;
/** How long a video lasts. Nothing when this browser can't tell. */
const lengthOf = (file: File) => new Promise<number | undefined>((done) => {
  const v = document.createElement("video"), src = URL.createObjectURL(file), end = (n?: number) => { URL.revokeObjectURL(src); done(n); };
  v.preload = "metadata";
  v.onloadedmetadata = () => end(v.duration);
  v.onerror = () => end();
  v.src = src;
});
export function Video({ l, set }: { l: Listing; set: StepProps["set"] }) {
  const { busy, error, run } = useSaving(), [percent, setPercent] = useState(0);
  const add = (f: File) => run(async () => {
    setPercent(0);
    if (f.size > BIGGEST) throw new UploadError("That video is over 50 MB. Choose a shorter one.");
    const seconds = await lengthOf(f);
    if (seconds && seconds > 31) throw new UploadError(`That video is ${Math.round(seconds)} seconds long. Trim it to 30 or less.`);
    set({ video: await uploadFile(f, { folder: "vendorMedia", onProgress: setPercent }) });
  });
  return (
    <>
      {l.video ? <div className="sell-file"><FileCheck2 aria-hidden /><b><a className="k-link" href={l.video} target="_blank" rel="noreferrer">Watch your video</a></b><Btn kind="soft" small onClick={() => { const { video } = l; set({ video: "" }); toast("Video removed", { label: "Undo", run: () => set({ video }) }); }}>Remove</Btn></div>
        : <label className="k-drop" aria-busy={busy || undefined}><b aria-live="polite">{busy ? `Uploading ${percent}%` : "Choose a video"}</b><span>MP4 or MOV, up to 50 MB</span><input type="file" accept="video/mp4,video/quicktime" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void add(f); e.target.value = ""; }} /></label>}
      <FormAlert message={error} />
    </>
  );
}

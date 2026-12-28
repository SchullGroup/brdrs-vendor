"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Upload } from "lucide-react";
import { Failed, Group, Loaded, Tick } from "@/components/parts";
import { Btn, Confirm, Notice, Page, Status } from "@/kit/kit";
import { errorMessage } from "@/lib/api/client";
import {
  useAddMedia,
  useAmenities,
  useMedia,
  useRemoveMedia,
  useReorderMedia,
  useSaveAmenities,
  useSetCover,
  useUpdateCaption,
  type Amenities,
  type Media,
  type MediaItem,
} from "@/lib/api/listing";
import { uploadFile, UploadError } from "@/lib/upload";
import { inputClass } from "./form-controls";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const MB = 1024 * 1024;

// A file on its way to the upload service and then the listing.
type PendingUpload = { key: string; name: string; percent: number; video: boolean };

export function PhotosAmenities() {
  const media = useMedia();
  const addMedia = useAddMedia();
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  // Photos go to the listing as soon as they upload; checks match the backend's limits.
  function addFiles(files: FileList) {
    if (!media.data) return;
    const { items, limits } = media.data;
    const errors: string[] = [];
    let total = items.length + uploads.length;
    let hasVideo = items.some((m) => m.type === "VIDEO") || uploads.some((u) => u.video);
    const accepted: File[] = [];
    for (const file of files) {
      const video = limits.videoMimeTypes.includes(file.type);
      const photo = limits.photoMimeTypes.includes(file.type);
      if (!video && !photo) errors.push(`${file.name} isn’t a JPG, PNG or MP4.`);
      else if (photo && file.size > limits.photoMaxBytes)
        errors.push(`${file.name} is over ${limits.photoMaxBytes / MB} MB.`);
      else if (video && file.size > limits.videoMaxBytes)
        errors.push(`${file.name} is over ${limits.videoMaxBytes / MB} MB.`);
      else if (video && hasVideo) errors.push(`${file.name}: there’s room for one video only.`);
      else if (total >= limits.maxItems) errors.push(`${file.name}: you already have ${limits.maxItems}, which is the most you can show.`);
      else {
        if (video) hasVideo = true;
        total++;
        accepted.push(file);
      }
    }
    setFileErrors(errors);
    accepted.forEach(start);
  }

  async function start(file: File) {
    const key = crypto.randomUUID();
    const video = file.type.startsWith("video/");
    const progress = (percent: number) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, percent } : u)));
    setUploads((list) => [...list, { key, name: file.name, percent: 0, video }]);
    try {
      const url = await uploadFile(file, { folder: "vendorMedia", onProgress: progress });
      await addMedia.mutateAsync({
        url,
        caption: file.name.replace(/\.[^.]+$/, "").slice(0, 150),
        mimeType: file.type,
        sizeBytes: file.size,
      });
    } catch (error) {
      const message = error instanceof UploadError ? error.message : errorMessage(error, "The upload failed. Try again.");
      setFileErrors((list) => [...list, `${file.name}: ${message}`]);
    } finally {
      setUploads((list) => list.filter((u) => u.key !== key));
    }
  }

  const openPicker = () => fileInput.current?.click();

  return (
    <Page
      title="Photos and facilities"
      intro="The first photo sells the place. Use your own, taken in daylight if you can."
      actions={<Btn disabled={!media.data} onClick={openPicker}><Upload aria-hidden />Add photos</Btn>}
    >
      {/* Hidden; the buttons open it, so it's reachable by keyboard. */}
      <input
        ref={fileInput}
        type="file"
        multiple
        accept={media.data ? [...media.data.limits.photoMimeTypes, ...media.data.limits.videoMimeTypes].join(",") : undefined}
        hidden
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = ""; // so picking the same file again still fires a change
        }}
      />
      {fileErrors.length > 0 && (
        <Notice tone="bad" alert title={`We couldn’t add ${plural(fileErrors.length, "file")}`} actions={<Btn small kind="white" onClick={() => setFileErrors([])}>Got it</Btn>}>
          {fileErrors.map((error) => <span key={error} className="block">{error}</span>)}
        </Notice>
      )}
      <Loaded query={media} what="your photos">
        {(data) => <Photos media={data} uploads={uploads} onFiles={addFiles} onChoose={openPicker} />}
      </Loaded>
      <AmenitiesSection />
    </Page>
  );
}

function Photos({
  media,
  uploads,
  onFiles,
  onChoose,
}: {
  media: Media;
  uploads: PendingUpload[];
  onFiles: (files: FileList) => void;
  onChoose: () => void;
}) {
  const reorder = useReorderMedia();
  const setCover = useSetCover();
  const remove = useRemoveMedia();
  const [dragging, setDragging] = useState<number | null>(null); // index of the tile being dragged
  const [editingId, setEditingId] = useState<string | null>(null); // the tile whose caption is open
  const [dropActive, setDropActive] = useState(false);
  const [removing, setRemoving] = useState<MediaItem | null>(null);

  const items = media.items;
  const photoCount = items.filter((m) => m.type === "PHOTO").length;
  const videoCount = items.length - photoCount;
  const error = reorder.error ?? setCover.error;
  // Cover and remove wait for the answer; reordering shows straight away.
  const busyId = setCover.isPending ? setCover.variables : remove.isPending ? remove.variables : null;

  function move(from: number, to: number) {
    if (from === to) return;
    const ids = items.map((m) => m.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    reorder.mutate(ids);
  }

  const round = "grid size-11 cursor-pointer place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-3 focus-visible:outline-white [@media(hover:hover)]:hover:bg-black/80";

  return (
    <Group
      title={`${plural(photoCount, "photo")}${videoCount > 0 ? ` and ${plural(videoCount, "video")}` : ""}`}
      note={items.length > 1 ? "Drag them into order, or use the arrows. Changes save as you make them." : "Changes save as you make them."}
    >
      {items.length + uploads.length > 0 && (
        <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item, i) => {
            const caption = captionOf(item);
            const busy = busyId === item.id;
            return (
              <li
                key={item.id}
                // A draggable tile won't let the caption field be clicked into or selected.
                draggable={editingId !== item.id}
                onDragStart={(e) => {
                  setDragging(i);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => setDragging(null)}
                onDragOver={(e) => {
                  if (dragging !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging !== null) move(dragging, i);
                  setDragging(null);
                }}
                className={`min-w-0 transition-opacity ${dragging === i || busy ? "opacity-50" : ""}`}
              >
                <div className="relative">
                  <MediaPreview item={item} />
                  {item.isCover && <span className="absolute top-3 left-3"><Status tone="info">Cover</Status></span>}
                  {/* Reordering without a mouse. */}
                  <div className="absolute right-3 bottom-3 flex gap-1.5">
                    {i > 0 && <button type="button" onClick={() => move(i, i - 1)} className={round} aria-label={`Move ${caption} earlier`}><ChevronLeft className="size-5" aria-hidden /></button>}
                    {i < items.length - 1 && <button type="button" onClick={() => move(i, i + 1)} className={round} aria-label={`Move ${caption} later`}><ChevronRight className="size-5" aria-hidden /></button>}
                  </div>
                </div>
                {editingId === item.id ? (
                  <CaptionForm item={item} onDone={() => setEditingId(null)} />
                ) : (
                  <>
                    <p className={`mt-3 truncate font-semibold ${item.caption ? "" : "text-(--soft)"}`}>{item.caption ?? "No description yet"}</p>
                    <div className="mt-1 flex flex-wrap gap-x-5 text-[15px] *:min-h-11">
                      <button type="button" onClick={() => setEditingId(item.id)} className="k-link">Describe it<span className="sr-only">: {caption}</span></button>
                      {!item.isCover && item.type === "PHOTO" && <button type="button" disabled={busyId !== null} onClick={() => setCover.mutate(item.id)} className="k-link disabled:opacity-60">Make it the cover<span className="sr-only">: {caption}</span></button>}
                      <button type="button" disabled={busyId !== null} onClick={() => setRemoving(item)} className="k-link text-(--soft)! disabled:opacity-60">Remove<span className="sr-only"> {caption}</span></button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
          {uploads.map((u) => (
            <li key={u.key} className="min-w-0">
              <div className="grid aspect-[3/2] w-full content-center gap-3 rounded-(--r) bg-(--raise) px-8">
                <div role="progressbar" aria-label={`Uploading ${u.name}`} aria-valuenow={u.percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-(--line-2)">
                  <div className="h-full origin-left bg-(--blue) transition-transform" style={{ transform: `scaleX(${u.percent / 100})` }} />
                </div>
                <p className="text-center text-[15px] text-(--soft)">Uploading, {u.percent}%</p>
              </div>
              <p className="mt-3 truncate font-semibold">{u.name}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 empty:hidden"><Failed error={error} fallback="We couldn’t change your photos. Try again." /></div>

      <div
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDropActive(false);
          if (e.dataTransfer.files.length > 0) onFiles(e.dataTransfer.files);
        }}
        className={`mt-8 flex flex-col gap-4 rounded-(--r) border-2 border-dashed p-6 transition-colors sm:flex-row sm:items-center ${dropActive ? "border-(--ink) bg-(--tint)" : "border-(--line-2)"}`}
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Drop photos or one short video here</p>
          <p className="text-[15px] text-(--soft)">JPG or PNG up to {media.limits.photoMaxBytes / MB} MB. MP4 up to {media.limits.videoMaxBytes / MB} MB.</p>
        </div>
        <div><Btn small kind="soft" onClick={onChoose}>Choose files</Btn></div>
      </div>

      <Confirm
        open={!!removing}
        onClose={() => {
          remove.reset();
          setRemoving(null);
        }}
        danger
        title={`Remove this ${removing?.type === "VIDEO" ? "video" : "photo"}?`}
        action="Remove"
        busy={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      >
        <p>Guests stop seeing it straight away. You’d need to upload it again to bring it back.</p>
        <div className="mt-3 empty:hidden"><Failed error={remove.error} fallback="We couldn’t remove it. Try again." /></div>
      </Confirm>
    </Group>
  );
}

// Captions are the listing's alt text, so they say what the photo shows.
function CaptionForm({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  const update = useUpdateCaption();
  const [caption, setCaption] = useState(item.caption ?? "");
  const id = `caption-${item.id}`;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    update.mutate({ id: item.id, caption: caption.trim() || null }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 grid gap-3">
      <label htmlFor={id} className="sr-only">What the photo shows</label>
      <input
        id={id}
        autoFocus
        maxLength={150}
        placeholder="The pool at sunset"
        className={inputClass}
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
        }}
      />
      <Failed error={update.error} fallback="We couldn’t save that. Try again." />
      <div className="k-acts">
        <Btn small type="submit" busy={update.isPending}>Save</Btn>
        <Btn small kind="soft" onClick={onDone}>Cancel</Btn>
      </div>
    </form>
  );
}

const captionOf = (item: MediaItem) => item.caption || (item.type === "VIDEO" ? "Video" : "Photo");

function MediaPreview({ item }: { item: MediaItem }) {
  const box = "aspect-[3/2] w-full rounded-(--r)";
  if (item.type === "VIDEO") {
    return <video src={item.url} controls muted preload="metadata" aria-label={captionOf(item)} className={`${box} bg-black object-cover`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- links from the upload service, not configured for next/image
  return <img src={item.url} alt={captionOf(item)} draggable={false} className={`${box} object-cover`} />;
}

function AmenitiesSection() {
  const amenities = useAmenities();
  const save = useSaveAmenities();
  // Bumped on Save and Cancel, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden after navigating away (docs: guides/preserving-ui-state).
  // The draft is kept, but a "Changes saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <Loaded query={amenities} what="your facilities">
      {(data) => (
        <div>
          <AmenitiesForm
            key={resets}
            data={data}
            onEdit={() => setSaved(false)}
            onSubmit={(input) => {
              setSaved(false);
              save.mutate(input, {
                onSuccess: () => {
                  setResets((n) => n + 1);
                  setSaved(true);
                },
              });
            }}
            onCancel={() => {
              setResets((n) => n + 1);
              setSaved(false);
              save.reset();
            }}
          />
          <div className="mt-6 grid gap-3">
            <Failed error={save.error} fallback="We couldn’t save your changes. Try again." />
            {/* Outside the form, so the status survives the remount on Save and is announced. */}
            <div className="k-acts">
              <Btn type="submit" form="amenities-form" busy={save.isPending}>Save facilities</Btn>
              <Btn type="reset" kind="soft" form="amenities-form">Undo changes</Btn>
              <p role="status" className="font-semibold text-(--good) empty:hidden">{saved && "Saved"}</p>
            </div>
          </div>
        </div>
      )}
    </Loaded>
  );
}

function AmenitiesForm({
  data,
  onEdit,
  onSubmit,
  onCancel,
}: {
  data: Amenities;
  onEdit: () => void;
  onSubmit: (input: { amenities: string[]; discoveryTags: string[] }) => void;
  onCancel: () => void;
}) {
  const selected = (list: Amenities["amenities"]) => list.filter((a) => a.selected).map((a) => a.key);
  const [amenities, setAmenities] = useState(() => selected(data.amenities));
  const [tags, setTags] = useState(() => selected(data.discoveryTags));

  return (
    <form
      id="amenities-form"
      className="grid items-start gap-10 lg:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ amenities, discoveryTags: tags });
      }}
      onReset={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <Checklist
        legend="What you have"
        note="Tick only what every guest can use."
        options={data.amenities}
        checked={amenities}
        onChange={(next) => {
          setAmenities(next);
          onEdit();
        }}
      />
      <Checklist
        legend="How people find you"
        note="We use these when someone searches or filters."
        options={data.discoveryTags}
        checked={tags}
        onChange={(next) => {
          setTags(next);
          onEdit();
        }}
      />
    </form>
  );
}

function Checklist({ legend, note, options, checked, onChange }: { legend: string; note: string; options: { key: string; label: string }[]; checked: string[]; onChange: (checked: string[]) => void }) {
  return (
    <fieldset>
      <legend className="k-h2 font-display">{legend}</legend>
      <p className="mt-1 mb-3 text-[15px] text-(--soft)">{note}</p>
      <div className="grid gap-x-6 min-[420px]:grid-cols-2">
        {options.map(({ key, label }) => (
          <Tick key={key} label={label} checked={checked.includes(key)} onChange={(e) => onChange(e.target.checked ? [...checked, key] : checked.filter((k) => k !== key))} />
        ))}
      </div>
    </fieldset>
  );
}

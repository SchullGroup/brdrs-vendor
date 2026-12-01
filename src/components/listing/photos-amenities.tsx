"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Upload } from "lucide-react";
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

const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60";
const card = "rounded-lg border border-line bg-white p-6";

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
      if (!video && !photo) errors.push(`${file.name}: choose a JPG, PNG or MP4 file.`);
      else if (photo && file.size > limits.photoMaxBytes)
        errors.push(`${file.name}: photos can be up to ${limits.photoMaxBytes / MB} MB.`);
      else if (video && file.size > limits.videoMaxBytes)
        errors.push(`${file.name}: videos can be up to ${limits.videoMaxBytes / MB} MB.`);
      else if (video && hasVideo) errors.push(`${file.name}: you can add one video.`);
      else if (total >= limits.maxItems) errors.push(`${file.name}: a listing can have up to ${limits.maxItems} photos and videos.`);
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
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Photos &amp; Amenities</h1>
        <button
          type="button"
          disabled={!media.data}
          onClick={openPicker}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Upload className="size-4" aria-hidden />
          Upload photos
        </button>
      </div>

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

      <section className={`mt-6 ${card}`}>
        {media.isError ? (
          <div role="alert">
            <p className="text-[15px]">{errorMessage(media.error, "We couldn't load your photos.")}</p>
            <button type="button" onClick={() => media.refetch()} className={`mt-4 ${buttonClass}`}>
              Try again
            </button>
          </div>
        ) : !media.data ? (
          <p role="status" className="text-[15px] text-muted">
            Loading photos…
          </p>
        ) : (
          <Photos media={media.data} uploads={uploads} onFiles={addFiles} onChoose={openPicker} />
        )}

        {fileErrors.length > 0 && (
          <div role="alert" className="mt-3 text-sm text-red-600">
            <p>{plural(fileErrors.length, "file")} couldn&apos;t be added:</p>
            <ul className="mt-1 list-disc pl-5">
              {fileErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <AmenitiesSection />
    </>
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

  const items = media.items;
  const photoCount = items.filter((m) => m.type === "PHOTO").length;
  const videoCount = items.length - photoCount;
  const error = reorder.error ?? setCover.error ?? remove.error;
  // Cover and remove wait for the answer; reordering shows straight away.
  const busyId = setCover.isPending ? setCover.variables : remove.isPending ? remove.variables : null;

  function move(from: number, to: number) {
    if (from === to) return;
    const ids = items.map((m) => m.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    reorder.mutate(ids);
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">Photos</h2>
        <p className="text-[15px] font-medium text-brand">
          {plural(photoCount, "photo")}
          {videoCount > 0 && ` · ${plural(videoCount, "video")}`}
          {items.length > 1 && " · Drag to reorder"}
        </p>
      </div>

      {items.length + uploads.length > 0 && (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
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
                className={`group min-w-0 ${dragging === i || busy ? "opacity-50" : ""}`}
              >
                <div className="relative">
                  <MediaPreview item={item} />
                  {/* Reordering without a mouse. Always shown on touch screens. */}
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
                    {i > 0 && (
                      <button
                        type="button"
                        onClick={() => move(i, i - 1)}
                        className="grid size-8 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
                      >
                        <ChevronLeft className="size-4" aria-hidden />
                        <span className="sr-only">Move {caption} earlier</span>
                      </button>
                    )}
                    {i < items.length - 1 && (
                      <button
                        type="button"
                        onClick={() => move(i, i + 1)}
                        className="grid size-8 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
                      >
                        <ChevronRight className="size-4" aria-hidden />
                        <span className="sr-only">Move {caption} later</span>
                      </button>
                    )}
                  </div>
                </div>
                {editingId === item.id ? (
                  <CaptionForm item={item} onDone={() => setEditingId(null)} />
                ) : (
                  <div className="mt-4 flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-medium">
                      {caption}
                      {item.isCover && " · Cover"}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingId(item.id)}
                      className="shrink-0 text-[13px] text-brand hover:underline"
                    >
                      Edit<span className="sr-only"> caption: {caption}</span>
                    </button>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between gap-3 text-[13px]">
                  {item.isCover ? (
                    <span className="text-brand">Cover photo</span>
                  ) : item.type === "PHOTO" ? (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => setCover.mutate(item.id)}
                      className="text-brand hover:underline disabled:opacity-60"
                    >
                      Set as cover<span className="sr-only">: {caption}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => remove.mutate(item.id)}
                    className="text-muted hover:text-ink disabled:opacity-60"
                  >
                    {busy && remove.isPending ? "Removing…" : "Remove"}
                    <span className="sr-only"> {caption}</span>
                  </button>
                </div>
              </li>
            );
          })}
          {uploads.map((u) => (
            <li key={u.key} className="min-w-0">
              <div className="grid aspect-[3/2] w-full place-items-center rounded-md bg-subtle px-6">
                <div className="w-full">
                  <div
                    role="progressbar"
                    aria-label={`Uploading ${u.name}`}
                    aria-valuenow={u.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-line"
                  >
                    <div className="h-full bg-brand transition-[width]" style={{ width: `${u.percent}%` }} />
                  </div>
                  <p className="mt-2 text-center text-[13px] text-muted">Uploading · {u.percent}%</p>
                </div>
              </div>
              <p className="mt-4 truncate text-sm font-medium">{u.name}</p>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {errorMessage(error, "We couldn't update your photos. Try again.")}
        </p>
      )}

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
        className={`mt-5 flex flex-col gap-4 rounded-md border border-dashed p-5 sm:flex-row sm:items-center ${
          dropActive ? "border-brand bg-brand-soft" : "border-line bg-subtle"
        }`}
      >
        <Upload className="hidden size-5 shrink-0 text-muted sm:block" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Drop photos or a short video here</p>
          <p className="mt-1 text-[13px] text-muted">
            JPG, PNG or MP4 · Photos up to {media.limits.photoMaxBytes / MB} MB · Video up to{" "}
            {media.limits.videoMaxBytes / MB} MB
          </p>
        </div>
        <button type="button" onClick={onChoose} className={`self-start sm:self-auto ${buttonClass}`}>
          Choose files
        </button>
      </div>
      <p className="mt-4 text-sm text-muted">
        Photo changes are saved as you make them. Save changes below applies amenities and discovery tags.
      </p>
    </>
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
    <form onSubmit={handleSubmit} className="mt-4">
      <label htmlFor={id} className="sr-only">
        Caption
      </label>
      <input
        id={id}
        autoFocus
        maxLength={150}
        placeholder="What the photo shows"
        className="h-9 w-full rounded-md border border-line bg-white px-2.5 text-sm"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
        }}
      />
      <div className="mt-2 flex gap-3 text-[13px]">
        <button type="submit" disabled={update.isPending} className="font-medium text-brand hover:underline disabled:opacity-60">
          {update.isPending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} className="text-muted hover:text-ink">
          Cancel
        </button>
      </div>
      {update.error && (
        <p role="alert" className="mt-2 text-[13px] text-red-600">
          {errorMessage(update.error, "We couldn't save the caption.")}
        </p>
      )}
    </form>
  );
}

const captionOf = (item: MediaItem) => item.caption || (item.type === "VIDEO" ? "Video" : "Photo");

function MediaPreview({ item }: { item: MediaItem }) {
  const box = "aspect-[3/2] w-full rounded-md";
  if (item.type === "VIDEO") {
    return <video src={item.url} controls muted preload="metadata" aria-label={captionOf(item)} className={`${box} bg-ink object-cover`} />;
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

  if (amenities.isError) {
    return (
      <div role="alert" className={`mt-6 ${card}`}>
        <p className="text-[15px]">{errorMessage(amenities.error, "We couldn't load your amenities.")}</p>
        <button type="button" onClick={() => amenities.refetch()} className={`mt-4 ${buttonClass}`}>
          Try again
        </button>
      </div>
    );
  }
  if (!amenities.data) return null;

  return (
    <>
      <AmenitiesForm
        key={resets}
        data={amenities.data}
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

      {save.error && (
        <p role="alert" className="mt-6 text-right text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save your changes. Try again.")}
        </p>
      )}
      {/* Outside the form, so the status survives the remount on Save and is announced. */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <p role="status" className="text-sm text-success">
          {saved && "Changes saved"}
        </p>
        <button type="reset" form="amenities-form" className={buttonClass}>
          Cancel
        </button>
        <button
          type="submit"
          form="amenities-form"
          disabled={save.isPending}
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {save.isPending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </>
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
      className="mt-6 grid items-start gap-5 xl:grid-cols-2"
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
        legend="Amenities"
        options={data.amenities}
        checked={amenities}
        onChange={(next) => {
          setAmenities(next);
          onEdit();
        }}
      />
      <Checklist
        legend="Discovery tags"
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

function Checklist({
  legend,
  options,
  checked,
  onChange,
}: {
  legend: string;
  options: { key: string; label: string }[];
  checked: string[];
  onChange: (checked: string[]) => void;
}) {
  return (
    <fieldset className={card}>
      <legend className="float-left text-lg font-semibold">{legend}</legend>
      {/* Two columns from sm, filled down each column as in the design. */}
      <div
        className="clear-left grid gap-x-5 gap-y-4 pt-5 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-(--rows)"
        style={{ "--rows": `repeat(${Math.ceil(options.length / 2)}, auto)` } as React.CSSProperties}
      >
        {options.map(({ key, label }) => (
          <label key={key} className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-brand"
              checked={checked.includes(key)}
              onChange={(e) => onChange(e.target.checked ? [...checked, key] : checked.filter((k) => k !== key))}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Upload } from "lucide-react";
import { amenityLabel, discoveryTagLabel } from "@/lib/labels";
import {
  selectCurrentBranch,
  useVendorStore,
  type Amenity,
  type Branch,
  type BranchPhoto,
  type DiscoveryTag,
} from "@/store/vendor-store";

const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

export function PhotosAmenities() {
  const branch = useVendorStore(selectCurrentBranch);
  // Bumped on Save and Cancel, so the form remounts with the stored values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden after navigating away (docs: guides/preserving-ui-state).
  // The draft is kept, but a "Changes saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <>
      {branch && (
        <PhotosForm
          key={resets}
          branch={branch}
          onEdit={() => setSaved(false)}
          onSaved={() => {
            setResets((n) => n + 1);
            setSaved(true);
          }}
          onCancel={() => {
            setResets((n) => n + 1);
            setSaved(false);
          }}
        />
      )}

      {/* Outside the form, so the status survives the remount on Save and is announced. */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <p role="status" className="text-sm text-success">
          {saved && "Changes saved"}
        </p>
        {/* A reset, so the form can release its unsaved files before it remounts. */}
        <button type="reset" form="photos-form" className={buttonClass}>
          Cancel
        </button>
        <button
          type="submit"
          form="photos-form"
          className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
        >
          Save changes
        </button>
      </div>
    </>
  );
}

// Spec, open question 5.
const imageTypes = ["image/jpeg", "image/png"];
const videoType = "video/mp4";
const maxImageSize = 10 * 1024 * 1024;
const maxVideoSize = 50 * 1024 * 1024;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function PhotosForm({
  branch,
  onEdit,
  onSaved,
  onCancel,
}: {
  branch: Branch;
  onEdit: () => void;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const stored = useVendorStore((s) => s.photos);
  const replacePhotos = useVendorStore((s) => s.replacePhotos);
  const updateBranch = useVendorStore((s) => s.updateBranch);

  const [photos, setPhotos] = useState(() => stored.filter((p) => p.branchId === branch.id));
  const [amenities, setAmenities] = useState(branch.amenities);
  const [tags, setTags] = useState(branch.tags);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState<number | null>(null); // index of the tile being dragged
  const [dropActive, setDropActive] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Files picked in this draft. Save and Cancel release the ones that aren't kept.
  const created = useRef<string[]>([]);
  const releaseUnsaved = (kept: BranchPhoto[]) => {
    const keep = new Set(kept.map((p) => p.fileUrl));
    created.current.filter((u) => !keep.has(u)).forEach((u) => URL.revokeObjectURL(u));
  };

  const coverId = photos.find((p) => p.kind === "image")?.id;
  const imageCount = photos.filter((p) => p.kind === "image").length;
  const videoCount = photos.length - imageCount;

  function edit(next: BranchPhoto[]) {
    setPhotos(next);
    onEdit();
  }

  function move(from: number, to: number) {
    if (from === to) return;
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    edit(next);
  }

  function addFiles(files: FileList) {
    const errors: string[] = [];
    const added: BranchPhoto[] = [];
    let hasVideo = videoCount > 0;
    for (const file of files) {
      const kind = imageTypes.includes(file.type) ? "image" : file.type === videoType ? "video" : null;
      if (!kind) errors.push(`${file.name}: choose a JPG, PNG or MP4 file.`);
      else if (kind === "image" && file.size > maxImageSize) errors.push(`${file.name}: photos can be up to 10 MB.`);
      else if (kind === "video" && file.size > maxVideoSize) errors.push(`${file.name}: videos can be up to 50 MB.`);
      else if (kind === "video" && hasVideo) errors.push(`${file.name}: you can add one video.`);
      else {
        if (kind === "video") hasVideo = true;
        const url = URL.createObjectURL(file);
        created.current.push(url);
        added.push({
          id: `photo-${crypto.randomUUID()}`,
          branchId: branch.id,
          kind,
          caption: file.name.replace(/\.[^.]+$/, ""), // spec, open question 3
          fileName: file.name,
          fileSize: file.size,
          fileUrl: url,
        });
      }
    }
    setFileErrors(errors);
    if (added.length > 0) edit([...photos, ...added]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    releaseUnsaved(photos);
    replacePhotos(branch.id, photos);
    updateBranch(branch.id, { amenities, tags });
    onSaved();
  }

  return (
    <form
      id="photos-form"
      onSubmit={handleSubmit}
      onReset={(e) => {
        e.preventDefault();
        releaseUnsaved([]);
        onCancel();
      }}
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Photos &amp; Amenities</h1>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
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
        accept={[...imageTypes, videoType].join(",")}
        hidden
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = ""; // so picking the same file again still fires a change
        }}
      />

      <section className="mt-6 rounded-lg border border-line bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">Photos</h2>
          <p className="text-[15px] font-medium text-brand">
            {plural(imageCount, "photo")}
            {videoCount > 0 && ` · ${plural(videoCount, "video")}`}
            {photos.length > 1 && " · Drag to reorder"}
          </p>
        </div>

        {photos.length > 0 && (
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {photos.map((photo, i) => (
              <li
                key={photo.id}
                draggable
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
                className={`group min-w-0 ${dragging === i ? "opacity-50" : ""}`}
              >
                <div className="relative">
                  <PhotoPreview photo={photo} />
                  {/* Reordering without a mouse. Always shown on touch screens. */}
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
                    {i > 0 && (
                      <button
                        type="button"
                        onClick={() => move(i, i - 1)}
                        className="grid size-8 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
                      >
                        <ChevronLeft className="size-4" aria-hidden />
                        <span className="sr-only">Move {photo.caption} earlier</span>
                      </button>
                    )}
                    {i < photos.length - 1 && (
                      <button
                        type="button"
                        onClick={() => move(i, i + 1)}
                        className="grid size-8 place-items-center rounded-full bg-white/90 shadow-sm hover:bg-white"
                      >
                        <ChevronRight className="size-4" aria-hidden />
                        <span className="sr-only">Move {photo.caption} later</span>
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-4 truncate text-sm font-medium">
                  {photo.caption}
                  {photo.id === coverId && " · Cover"}
                </p>
                <div className="mt-3 flex items-center justify-between gap-3 text-[13px]">
                  {photo.id === coverId ? (
                    <span className="text-brand">Cover photo</span>
                  ) : photo.kind === "image" ? (
                    <button type="button" onClick={() => move(i, 0)} className="text-brand hover:underline">
                      Set as cover<span className="sr-only">: {photo.caption}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => edit(photos.filter((p) => p.id !== photo.id))}
                    className="text-muted hover:text-ink"
                  >
                    Remove<span className="sr-only"> {photo.caption}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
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
            if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
          }}
          className={`mt-5 flex flex-col gap-4 rounded-md border border-dashed p-5 sm:flex-row sm:items-center ${
            dropActive ? "border-brand bg-brand-soft" : "border-line bg-subtle"
          }`}
        >
          <Upload className="hidden size-5 shrink-0 text-muted sm:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium">Drop photos or a short video here</p>
            <p className="mt-1 text-[13px] text-muted">JPG, PNG or MP4 · Photos up to 10 MB · Video up to 50 MB</p>
          </div>
          <button type="button" onClick={() => fileInput.current?.click()} className={`self-start sm:self-auto ${buttonClass}`}>
            Choose files
          </button>
        </div>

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

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
        <Checklist
          legend="Amenities"
          labels={amenityLabel}
          checked={amenities}
          onChange={(next) => {
            setAmenities(next);
            onEdit();
          }}
        />
        <Checklist
          legend="Discovery tags"
          labels={discoveryTagLabel}
          checked={tags}
          onChange={(next) => {
            setTags(next);
            onEdit();
          }}
        />
      </div>
    </form>
  );
}

function PhotoPreview({ photo }: { photo: BranchPhoto }) {
  const box = "aspect-[3/2] w-full rounded-md";
  if (!photo.fileUrl) {
    // Seeded photos have no file (spec, Decisions).
    return (
      <div className={`${box} grid place-items-center bg-subtle text-muted`}>
        <ImageIcon className="size-8" aria-hidden />
      </div>
    );
  }
  if (photo.kind === "video") {
    return <video src={photo.fileUrl} controls muted preload="metadata" aria-label={photo.caption} className={`${box} bg-ink object-cover`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- object URLs can't go through next/image
  return <img src={photo.fileUrl} alt={photo.caption} draggable={false} className={`${box} object-cover`} />;
}

function Checklist<K extends Amenity | DiscoveryTag>({
  legend,
  labels,
  checked,
  onChange,
}: {
  legend: string;
  labels: Record<K, string>;
  checked: K[];
  onChange: (checked: K[]) => void;
}) {
  const keys = Object.keys(labels) as K[];
  return (
    <fieldset className="rounded-lg border border-line bg-white p-6">
      <legend className="float-left text-lg font-semibold">{legend}</legend>
      {/* Two columns from sm, filled down each column as in the design. */}
      <div className="clear-left grid gap-x-5 gap-y-4 pt-5 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-3">
        {keys.map((key) => (
          <label key={key} className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-brand"
              checked={checked.includes(key)}
              onChange={(e) => onChange(e.target.checked ? [...checked, key] : checked.filter((k) => k !== key))}
            />
            {labels[key]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

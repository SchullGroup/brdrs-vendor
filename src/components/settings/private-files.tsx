"use client";

import { useId, useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { Btn } from "@/kit/kit";
import type { NewFile } from "@/lib/api/files";
import { formatFileSize } from "@/lib/format";
import { uploadPrivateFile } from "@/lib/upload";

const types = ["application/pdf", "image/png", "image/jpeg"];
const maxSize = 10 * 1024 * 1024;

/** Files only BRDRS sees. `send()` uploads them and gives back what the backend keeps; one that has gone up isn't sent twice. */
export function usePrivateFiles(folder: string, max = 5) {
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const sent = useRef(new Map<File, string>());

  return {
    files,
    error,
    max,
    add(picked: File[]) {
      const wrong = picked.find((f) => !types.includes(f.type) || f.size > maxSize);
      if (wrong) return setError(`${wrong.name} won’t work. Use a PDF, PNG or JPEG of 10 MB or less.`);
      const all = max === 1 ? picked.slice(0, 1) : [...files, ...picked];
      setError(all.length > max ? `You can send up to ${max} files.` : "");
      setFiles(all.slice(0, max));
    },
    remove: (file: File) => setFiles((all) => all.filter((f) => f !== file)),
    clear: () => setFiles([]),
    send: () =>
      Promise.all(
        files.map(async (file): Promise<NewFile> => {
          const objectKey = sent.current.get(file) ?? (await uploadPrivateFile(file, { folder }));
          sent.current.set(file, objectKey);
          return { name: file.name, objectKey, sizeBytes: file.size };
        }),
      ),
  };
}

export function PrivateFiles({ label, hint, busy, picked }: { label: string; hint?: string; busy?: boolean; picked: ReturnType<typeof usePrivateFiles> }) {
  const { files, error, max } = picked;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="k-legend mb-2">{label}</p>
      {files.map((file, i) => (
        <p key={i} className="mb-3 flex items-center gap-2 rounded-(--r-sm) bg-(--raise) py-1 pr-1 pl-4">
          <span className="min-w-0 truncate">{file.name}</span>
          <span className="shrink-0 text-(--soft)">{formatFileSize(file.size)}</span>
          <button type="button" disabled={busy} onClick={() => picked.remove(file)} className="k-x ml-auto shrink-0" aria-label={`Remove ${file.name}`}><X aria-hidden /></button>
        </p>
      ))}
      {/* Hidden; the button opens it, so it's reachable by keyboard. */}
      <input
        ref={input}
        type="file"
        accept={types.join(",")}
        multiple={max > 1}
        hidden
        onChange={(e) => {
          picked.add([...(e.target.files ?? [])]);
          e.target.value = ""; // so picking the same file again still fires a change
        }}
      />
      {(files.length < max || max === 1) && (
        <Btn small kind="soft" disabled={busy} onClick={() => input.current?.click()}>
          <Paperclip aria-hidden />
          {!files.length ? "Add a file" : max === 1 ? "Swap file" : "Add another"}
        </Btn>
      )}
      <p role={error ? "alert" : undefined} className={`mt-2 text-sm ${error ? "font-semibold text-(--bad)" : "text-(--soft)"}`}>
        {error || hint || "PDF, PNG or JPEG, up to 10 MB each."}
      </p>
    </div>
  );
}

import type { FileLink as File } from "@/lib/api/files";

// A file's name, linked when there's a link to open. A private file has none when the backend
// couldn't sign one.
export function FileLink({ file }: { file: File }) {
  if (!file.url) {
    return (
      <span>
        {file.name} <span className="text-muted">(can&apos;t be opened right now)</span>
      </span>
    );
  }
  return (
    <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
      {file.name}
    </a>
  );
}

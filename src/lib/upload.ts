/**
 * Uploads files to the shared S3 upload service (not BRDRS-BACKEND) using its
 * multipart flow: initialize → presigned part URLs → PUT each 5 MB chunk
 * straight to S3 → finalize. The returned link is what BRDRS-BACKEND stores.
 *
 * Ported from BRDRS-Organizer's services/upload.ts. Private files (documents,
 * evidence, attachments) have no plain link: BRDRS-BACKEND stores their key and
 * hands out short-lived signed links.
 */
const UPLOAD_BASE_URL = (process.env.NEXT_PUBLIC_UPLOAD_BASE_URL ?? "").replace(/\/+$/, "");

export type UploadOptions = {
  folder: string; // folder on the bucket, letters only, e.g. "vendorMedia"
  onProgress?: (percent: number) => void; // 0–100
  signal?: AbortSignal;
};

// A failed upload, with a message that can be shown as is.
export class UploadError extends Error {}

const MB = 1024 * 1024;
const CHUNK_SIZE = 5 * MB;
const CONCURRENCY = 5;
const MAX_ATTEMPTS = 6;

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
};

// Keys are {folder}/{name}, so a reused name would overwrite another file: add a random suffix.
function storedName(file: File) {
  const ext = extensionOf(file.name);
  const dot = file.name.lastIndexOf(".");
  const base = (dot === -1 ? file.name : file.name.slice(0, dot))
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
  return `${base || "file"}-${crypto.randomUUID().slice(0, 8)}${ext ? `.${ext}` : ""}`;
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(`${UPLOAD_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new UploadError("We couldn't reach the upload service. Check your connection.");
  }
  const data = (await response.json().catch(() => null)) as (T & { status?: boolean; message?: string }) | null;
  if (!response.ok || !data || data.status === false) {
    throw new UploadError(data?.message || `Upload failed (HTTP ${response.status}).`);
  }
  return data;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// PUTs one chunk to its presigned URL and resolves with the part's ETag.
function putPart(url: string, chunk: Blob, onLoaded: (bytes: number) => void, signal?: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    signal?.addEventListener("abort", abort, { once: true });
    const settle = () => signal?.removeEventListener("abort", abort);

    xhr.upload.onprogress = (event) => onLoaded(event.loaded);
    xhr.onload = () => {
      settle();
      const etag = xhr.getResponseHeader("ETag");
      if (xhr.status >= 200 && xhr.status < 300 && etag) {
        onLoaded(chunk.size);
        resolve(etag.replaceAll('"', ""));
      } else if (xhr.status >= 200 && xhr.status < 300) {
        // The bucket's CORS rules must expose ETag for multipart to work.
        reject(new UploadError("Upload part succeeded but its ETag wasn't readable."));
      } else {
        reject(new UploadError(`Upload part failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => {
      settle();
      reject(new UploadError("Upload part failed. Check your connection."));
    };
    xhr.onabort = () => {
      settle();
      reject(new DOMException("Upload canceled", "AbortError"));
    };
    xhr.open("PUT", url);
    xhr.send(chunk);
  });
}

// Private keys are private/{project}/{folder}/{file}; the backend checks the shape.
const PROJECT_NAME = "brdrs";

// Uploads a public file and resolves with its link.
export async function uploadFile(file: File, options: UploadOptions): Promise<string> {
  const { url } = await upload(file, options, "public");
  if (!url) throw new UploadError("Upload finished but no file link came back.");
  return url;
}

// Uploads a private file and resolves with its key, which is what the backend stores.
export async function uploadPrivateFile(file: File, options: UploadOptions): Promise<string> {
  return (await upload(file, options, "private")).key;
}

async function upload(
  file: File,
  { folder, onProgress, signal }: UploadOptions,
  visibility: "public" | "private",
): Promise<{ key: string; url?: string }> {
  const { fileId, fileKey } = await postJson<{ fileId: string; fileKey: string }>(
    "/multipart/initialize",
    {
      name: storedName(file),
      folderName: folder,
      contentType: file.type || "application/octet-stream",
      visibility,
      ...(visibility === "private" && { projectName: PROJECT_NAME }),
    },
    signal,
  );
  if (!fileId || !fileKey) throw new UploadError("The upload couldn't be started.");

  const partCount = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  const { parts } = await postJson<{ parts: { signedUrl: string; PartNumber: number }[] }>(
    "/multipart/presigned-url",
    { uploadId: fileId, filePath: fileKey, parts: partCount },
    signal,
  );

  // Bytes sent per part, for one overall percentage. Finalizing is the last 5%.
  const loaded = new Map<number, number>();
  const report = () => {
    const sent = [...loaded.values()].reduce((sum, n) => sum + n, 0);
    onProgress?.(Math.round((Math.min(sent, file.size) / (file.size || 1)) * 95));
  };
  report();

  const queue = [...parts];
  const uploaded: { PartNumber: number; ETag: string }[] = [];

  const worker = async () => {
    for (let part = queue.shift(); part; part = queue.shift()) {
      const { PartNumber, signedUrl } = part;
      const start = (PartNumber - 1) * CHUNK_SIZE;
      const chunk = file.slice(start, start + CHUNK_SIZE);
      for (let attempt = 1; ; attempt++) {
        try {
          const etag = await putPart(
            signedUrl,
            chunk,
            (bytes) => {
              loaded.set(PartNumber, bytes);
              report();
            },
            signal,
          );
          uploaded.push({ PartNumber, ETag: etag });
          break;
        } catch (error) {
          if (signal?.aborted || attempt >= MAX_ATTEMPTS) throw error;
          loaded.set(PartNumber, 0);
          await wait(2 ** attempt * 100);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, parts.length) }, worker));

  const finalized = await postJson<{ data?: { Location?: string } }>(
    "/multipart/finalize",
    // S3 needs the parts in order; they finish out of order.
    { fileId, fileKey, parts: uploaded.sort((a, b) => a.PartNumber - b.PartNumber) },
    signal,
  );
  onProgress?.(100);

  return { key: fileKey, url: finalized.data?.Location };
}

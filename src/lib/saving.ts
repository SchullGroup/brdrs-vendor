"use client";

import { useState } from "react";
import { toast } from "@/kit/toast";
import { errorMessage } from "./api/client";
import { UploadError } from "./upload";

const say = (error: unknown) =>
  error instanceof UploadError ? error.message : errorMessage(error, "That didn’t save. Try again.");

/**
 * For a form or a sheet: it stays open, with what was typed, when a save fails.
 *   const { busy, error, run } = useSaving();
 *   if (await run(() => api.put(…), "Saved")) onClose();
 */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return {
    busy,
    error,
    clear: () => setError(""),
    run: async (action: () => Promise<unknown>, said?: string) => {
      setBusy(true);
      setError("");
      try {
        await action();
        if (said) toast(said);
        return true;
      } catch (failure) {
        setError(say(failure));
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}

/** For a switch or a one-tap button, which have nowhere of their own to say what went wrong. */
export async function tap(action: () => Promise<unknown>, said?: string) {
  try {
    await action();
    if (said) toast(said);
    return true;
  } catch (failure) {
    toast(say(failure));
    return false;
  }
}

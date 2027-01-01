"use client";
import { Check, CloudOff } from "lucide-react";
import { Btn, Notice } from "@/kit/kit";
import type { useAutosave } from "./edits";

type Auto = ReturnType<typeof useAutosave>;

/** How saving is going, in a few words. */
export function SaveLine({ auto, offline, note }: { auto: Auto; offline?: boolean; note?: string }) {
  const off = offline ? "You’re offline. We’ll save this when you’re back." : auto.state === "failed" ? "Not saved yet. We’ll keep trying." : auto.state === "refused" ? "Not saved" : "";
  return (
    <p role="status" className="saved" data-off={off ? "" : undefined}>
      {off ? <><CloudOff aria-hidden />{off}</> : auto.state === "saving" ? (auto.held ? "Saves when you finish typing" : "Saving…") : <><Check aria-hidden /><span>Saved{note && <span className="max-sm:hidden">, {note}</span>}</span></>}
    </p>
  );
}
/** What went wrong with saving, and what to do about it. It stays in sight, because what they were typing may be further down. */
export const SaveTrouble = ({ auto }: { auto: Auto }) => (
  <>
    {(auto.state === "failed" || auto.refused.length > 0) && (
      <div className="sticky top-3 z-20 grid gap-3">
        {auto.state === "failed" && <Notice tone="warn" title="We can’t save right now" actions={<Btn small kind="white" onClick={() => void auto.saveNow()}>Try again</Btn>}>What you typed is still here, and we’ll keep trying. Leave this page open until it’s saved.</Notice>}
        {auto.refused.length > 0 && <Notice tone="bad" alert title="Your last change isn’t saved" actions={<Btn small kind="white" onClick={auto.putBack}>Undo it</Btn>}>{auto.refused.join(" ")}</Notice>}
      </div>
    )}
    {auto.shared && <Notice title="Someone else is changing this listing too">Their changes are on this page now. If you both change the same thing, the last one saved is kept.</Notice>}
  </>
);

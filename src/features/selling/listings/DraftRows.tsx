"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Card } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useListingActions } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { longDay } from "../lib";
import { Confirm, Photo } from "../ui";
import { KINDS, STEPS, type Listing } from "./model";
import { removeListing, restoreListing, titleOf } from "./store";

/** Unfinished listings, with the step to come back to. */
export function DraftRows({ drafts }: { drafts: Listing[] }) {
  const { remove } = useListingActions(), { busy, error, run, clear } = useSaving(), [asked, setAsked] = useState<Listing | null>(null);
  const drop = (l: Listing) => { if (LIVE) { clear(); return setAsked(l); } removeListing(l.id); toast("Draft deleted", { label: "Undo", run: () => restoreListing(l.id) }); };
  return (
    <Card title="Carry on with a draft" flush>
      <ul>{drafts.map((l) => {
        const steps = STEPS[l.kind], at = steps.findIndex((s) => s.id === l.step);
        return (
          <li key={l.id} className="flex items-center pr-3">
            <KitLink to={`/listings/setup?id=${l.id}`} className="k-row-link">
              {l.photos[0] ? <Photo src={l.photos[0].src} className="k-thumb" /> : <span className="k-thumb grid place-items-center bg-(--raise)" aria-hidden />}
              <span className="min-w-0"><b>{titleOf(l)}</b><small>{KINDS[l.kind].name}. Step {at + 1} of {steps.length}: {steps[at]?.name}. Saved {longDay(l.savedOn)}</small></span>
            </KitLink>
            <button type="button" className="sell-icon" aria-label={`Delete the draft ${titleOf(l)}`} onClick={() => drop(l)}><Trash2 aria-hidden /></button>
          </li>
        );
      })}</ul>
      <Confirm open={!!asked} onClose={() => setAsked(null)} title="Delete this draft?" action="Delete draft" danger busy={busy} onConfirm={async () => { if (asked && await run(() => remove(asked.id), "Draft deleted")) setAsked(null); }}>{asked && `${titleOf(asked)} and its photos are deleted for good.`}{error && <b role="alert" className="mt-3 block text-(--bad)">{error}</b>}</Confirm>
    </Card>
  );
}

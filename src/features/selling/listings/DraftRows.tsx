"use client";
import { Trash2 } from "lucide-react";
import { Card } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { longDay } from "../lib";
import { Photo } from "../ui";
import { KINDS, STEPS, type Listing } from "./model";
import { removeListing, restoreListing, titleOf } from "./store";

/** Unfinished listings, with the step to come back to. */
export function DraftRows({ drafts }: { drafts: Listing[] }) {
  const drop = (l: Listing) => { removeListing(l.id); toast("Draft deleted", { label: "Undo", run: () => restoreListing(l.id) }); };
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
    </Card>
  );
}

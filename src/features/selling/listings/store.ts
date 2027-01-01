"use client";
import { useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { useListingActions, useListingRows, useWholeListing, type NewListing } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { TODAY, uid } from "../lib";
import { asListing } from "./convert";
import { editListing, pickUp, saveListingNow, useEditsOf, withEdits } from "./edits";
import { blank, KINDS, type Kind, type Listing } from "./model";
import { SAMPLES } from "./samples";

/* The demo keeps its listings in this browser. Connected, they come from BRDRS: `useListings`, `useListing`, `useEditListing`
   and `useStartListing` choose. For loading and failed states give `<Ready query={…}>` the same question the page asks:
   `useListingRows()` or `useWholeListing(id)` in lib/api/listings.ts. It's only asked once. */
interface State { mine: Record<string, Listing>; removed: string[] }
const useStore = create<State>()(persist((): State => ({ mine: {}, removed: [] }), { name: "brdrs-vendor-listings", version: 1 }));

const merge = ({ mine, removed }: State) => [...Object.values(mine).filter((l) => !SAMPLES.some((s) => s.id === l.id)).reverse(), ...SAMPLES.map((s) => mine[s.id] ?? s)].filter((l) => !removed.includes(l.id));
/** Drafts saved before listings had a business belong to the first sample one. */
const sellerOf = (l: Listing) => l.vendor ?? SAMPLES[0].vendor;
function useDemoListings() {
  const state = useStore(), vendor = useMe().vendor.id;
  return useMemo(() => merge(state).filter((l) => sellerOf(l) === vendor), [state, vendor]);
}
function useDemoListing(id: string | null) {
  const vendor = useMe().vendor.id, l = useStore((s) => (!id || s.removed.includes(id) ? undefined : (s.mine[id] ?? SAMPLES.find((x) => x.id === id))));
  return l && sellerOf(l) === vendor ? l : undefined;
}

function useLiveListings() {
  const { vendor } = useMe(), rows = useListingRows().data?.listings;
  return useMemo(() => (rows ?? []).map((r) => asListing(r, vendor.id, vendor.timezone)), [rows, vendor.id, vendor.timezone]);
}
function useLiveListing(id: string | null) {
  const client = useQueryClient(), { vendor } = useMe(), whole = useWholeListing(id).data, typed = useEditsOf(id), here = !!whole;
  // Something typed before the page last closed still has to be saved.
  useEffect(() => { if (id && here) pickUp(client, id); }, [client, id, here]);
  return useMemo(() => whole && withEdits(asListing(whole, vendor.id, vendor.timezone), typed), [whole, typed, vendor.id, vendor.timezone]);
}

/** The open business's listings. Each business sells its own. Connected, these are only the start of each one (`facts.row`): its name, place, status, cover and lowest price. */
export const useListings = LIVE ? useLiveListings : useDemoListings;
/** One listing, all of it. Undefined while it loads, and when it isn't theirs. */
export const useListing = LIVE ? useLiveListing : useDemoListing;

function saveDemo(id: string, change: Partial<Listing>) {
  useStore.setState((s) => {
    const now = s.mine[id] ?? SAMPLES.find((l) => l.id === id);
    return now ? { mine: { ...s.mine, [id]: { ...now, savedOn: TODAY, ...change } } } : s;
  });
}
/** `edit` shows a change at once and saves it by itself, for typing. `save` waits until it's saved, for a button: give it to `run` or `tap`. */
export function useEditListing(id: string) {
  const client = useQueryClient();
  return LIVE
    ? { edit: (change: Partial<Listing>, later?: boolean) => editListing(client, id, change, later), save: (change: Partial<Listing>) => saveListingNow(client, id, change) }
    : { edit: (change: Partial<Listing>, later?: boolean) => { void later; saveDemo(id, change); }, save: async (change: Partial<Listing>) => saveDemo(id, change) };
}

/** Starts a draft and gives back its id. */
export function useStartListing() {
  const { start } = useListingActions(), vendor = useMe().vendor.id, branch = useCurrentBranch();
  return async (kind: Kind, more: Partial<Listing> = {}) => {
    if (LIVE) {
      const { sub, country, city, name, about } = more, input = { kind: kind.toUpperCase() as NewListing["kind"], subType: sub, branchId: branch?.id, country, city };
      return (await start(input, { ...(name && { title: name }), ...(about && { about }) })).id;
    }
    const id = `${kind}-${uid()}`;
    useStore.setState((s) => ({ mine: { ...s.mine, [id]: { ...blank(id, kind, TODAY, vendor), ...more } } }));
    return id;
  };
}
/** The demo can bring a deleted draft back. Connected, deleting is for good: `remove` in useListingActions. */
export const removeListing = (id: string) => useStore.setState((s) => ({ removed: [...s.removed, id] }));
export const restoreListing = (id: string) => useStore.setState((s) => ({ removed: s.removed.filter((r) => r !== id) }));
/** Puts the sample listings back as they were, for reviewing. */
export const resetListings = () => useStore.setState({ mine: {}, removed: [] });

export const titleOf = (l: Listing) => l.name.trim() || `Untitled ${KINDS[l.kind].name.toLowerCase()}`;

"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useMe } from "@/lib/api/me";
import { TODAY, uid } from "../lib";
import { blank, KINDS, type Kind, type Listing } from "./model";
import { SAMPLES } from "./samples";

/* Drafts are kept in this browser, so leaving and coming back works. TODO(backend): save drafts to the account instead. */
interface State { mine: Record<string, Listing>; removed: string[] }
const useStore = create<State>()(persist((): State => ({ mine: {}, removed: [] }), { name: "brdrs-vendor-listings", version: 1 }));

const merge = ({ mine, removed }: State) => [...Object.values(mine).filter((l) => !SAMPLES.some((s) => s.id === l.id)).reverse(), ...SAMPLES.map((s) => mine[s.id] ?? s)].filter((l) => !removed.includes(l.id));
/** Drafts saved before listings had a business belong to the first sample one. */
const sellerOf = (l: Listing) => l.vendor ?? SAMPLES[0].vendor;
/** The open business's listings. Each business sells its own. */
export function useListings() {
  const state = useStore(), vendor = useMe().vendor.id;
  return useMemo(() => merge(state).filter((l) => sellerOf(l) === vendor), [state, vendor]);
}
export function useListing(id: string | null) {
  const vendor = useMe().vendor.id, l = useStore((s) => (!id || s.removed.includes(id) ? undefined : (s.mine[id] ?? SAMPLES.find((x) => x.id === id))));
  return l && sellerOf(l) === vendor ? l : undefined;
}

export function saveListing(id: string, change: Partial<Listing>) {
  useStore.setState((s) => {
    const now = s.mine[id] ?? SAMPLES.find((l) => l.id === id);
    return now ? { mine: { ...s.mine, [id]: { ...now, savedOn: TODAY, ...change } } } : s;
  });
}
export function startListing(kind: Kind, vendor: string) {
  const id = `${kind}-${uid()}`;
  useStore.setState((s) => ({ mine: { ...s.mine, [id]: blank(id, kind, TODAY, vendor) } }));
  return id;
}
export const removeListing = (id: string) => useStore.setState((s) => ({ removed: [...s.removed, id] }));
export const restoreListing = (id: string) => useStore.setState((s) => ({ removed: s.removed.filter((r) => r !== id) }));
/** Puts the sample listings back as they were, for reviewing. */
export const resetListings = () => useStore.setState({ mine: {}, removed: [] });

export const titleOf = (l: Listing) => l.name.trim() || `Untitled ${KINDS[l.kind].name.toLowerCase()}`;

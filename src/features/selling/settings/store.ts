"use client";
import { persisted } from "@/features/joining/persist";
import { useMe } from "@/lib/api/me";
import { usePauseStatus, useSaveTaxDetails, useTaxDetails } from "@/lib/api/settings";
import { LIVE } from "@/lib/live";

/** A business its owner has paused or is closing. The demo keeps it in this browser. */
export interface Break { state: "paused" | "closing"; /** The day it comes back by itself. */ until: string; since: string }
const store = persisted<{ list: Record<string, Break> }>("brdrs-vendor-breaks", { list: {} });
/** Only owners can ask how it stands, and one BRDRS paused isn't the owner's own break. */
export function useBreak(vendor: string): Break | undefined {
  const demo = store.use().list[vendor], { data } = usePauseStatus(useMe().staff.role === "OWNER");
  if (!LIVE) return demo;
  return data && data.state !== "open" && (data.state === "closing" || data.by === "VENDOR") ? { state: data.state, until: data.until ?? "", since: data.since ?? "" } : undefined;
}
export const takeBreak = (vendor: string, b: Break) => store.set({ list: { ...store.get().list, [vendor]: b } });
export const endBreak = (vendor: string) => store.set({ list: Object.fromEntries(Object.entries(store.get().list).filter(([id]) => id !== vendor)) });

/** What goes on statements. */
export interface Tax { name: string; id: string; email: string }
const taxes = persisted<{ list: Record<string, Tax> }>("brdrs-vendor-tax", { list: {} });
export function useTax(vendor: string, start: Tax): Tax {
  const demo = taxes.use().list[vendor], { data } = useTaxDetails();
  if (!LIVE) return demo ?? start;
  return data ? { name: data.name, id: data.number, email: data.email } : start;
}
/** `await save(vendor.id, form)` inside `useSaving().run`: it can be refused. */
export function useSaveTax() {
  const save = useSaveTaxDetails();
  return async (vendor: string, t: Tax) => {
    if (LIVE) await save.mutateAsync({ name: t.name.trim(), number: t.id.trim(), email: t.email.trim() });
    else saveTax(vendor, t);
  };
}
const saveTax = (vendor: string, t: Tax) => taxes.set({ list: { ...taxes.get().list, [vendor]: t } });

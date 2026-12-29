"use client";
import { persisted } from "@/features/joining/persist";

/** A business its owner has paused or is closing. TODO(backend): the account's own status; for now it's kept in this browser. */
export interface Break { state: "paused" | "closing"; /** The day it comes back by itself. */ until: string; since: string }
const store = persisted<{ list: Record<string, Break> }>("brdrs-vendor-breaks", { list: {} });
export const useBreak = (vendor: string): Break | undefined => store.use().list[vendor];
export const takeBreak = (vendor: string, b: Break) => store.set({ list: { ...store.get().list, [vendor]: b } });
export const endBreak = (vendor: string) => store.set({ list: Object.fromEntries(Object.entries(store.get().list).filter(([id]) => id !== vendor)) });

/** What goes on statements. TODO(backend): tax details have no place in the API yet. */
export interface Tax { name: string; id: string; email: string }
const taxes = persisted<{ list: Record<string, Tax> }>("brdrs-vendor-tax", { list: {} });
export const useTax = (vendor: string, start: Tax): Tax => taxes.use().list[vendor] ?? start;
export const saveTax = (vendor: string, t: Tax) => taxes.set({ list: { ...taxes.get().list, [vendor]: t } });

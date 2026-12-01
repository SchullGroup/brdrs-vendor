/**
 * The vendor and branch picked in the sidebar switcher. null means the backend's default: the
 * user's first vendor membership, and /vendor/me's defaultBranchId.
 *
 * It's kept in localStorage so a reload opens the same place, but each tab keeps its own once
 * loaded: picking another vendor in one tab mustn't change which vendor another tab's requests
 * go to while its cache still holds the first vendor's data.
 */
import { useSyncExternalStore } from "react";

export type Workspace = { vendorId: string | null; branchId: string | null };

const STORAGE_KEY = "brdrs-vendor-workspace";
const empty: Workspace = { vendorId: null, branchId: null };

function readStored(): Workspace {
  if (typeof window === "undefined") return empty;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return empty;
    const { vendorId, branchId } = parsed as Partial<Workspace>;
    return {
      vendorId: typeof vendorId === "string" ? vendorId : null,
      branchId: typeof branchId === "string" ? branchId : null,
    };
  } catch {
    return empty;
  }
}

let current = readStored();
const listeners = new Set<() => void>();

export const getWorkspace = () => current;

export function setWorkspace(workspace: Workspace) {
  current = workspace;
  try {
    if (workspace.vendorId || workspace.branchId) localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore: the choice lasts until reload.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWorkspace() {
  return useSyncExternalStore(subscribe, getWorkspace, () => empty);
}

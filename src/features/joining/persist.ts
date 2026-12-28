"use client";
import { useSyncExternalStore } from "react";

/** A small store that survives a reload. TODO(backend): the server should hold these, so work started on a phone can be finished on a laptop. */
export function persisted<T extends object>(key: string, start: T, keep: (value: T) => Partial<T> = (v) => v) {
  let value: T | null = null;
  const heard = new Set<() => void>();
  const get = (): T => {
    if (typeof window === "undefined") return start;
    if (!value) {
      try { value = { ...start, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<T>) }; } catch { value = start; }
    }
    return value;
  };
  const set = (next: T) => {
    value = next;
    try { localStorage.setItem(key, JSON.stringify(keep(next))); } catch { /* Storage can be blocked; it then lasts until reload. */ }
    heard.forEach((f) => f());
  };
  const watch = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
  return { get, set, use: () => useSyncExternalStore(watch, get, () => start) };
}

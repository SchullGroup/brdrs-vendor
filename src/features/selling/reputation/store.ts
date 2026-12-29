"use client";
import { create } from "zustand";

/* TODO(backend): the API has reviews and replies, but no way to report one or to ask past guests. These last until reload. */
interface State { reported: Record<string, string>; asked: { vendor: string; on: string; how: string; people: number }[] }
const useStore = create<State>()(() => ({ reported: {}, asked: [{ vendor: "v-1", on: "2026-11-30", how: "Email", people: 46 }] }));
export const useReported = () => useStore((s) => s.reported);
export const reportReview = (id: string, why: string) => useStore.setState((s) => ({ reported: { ...s.reported, [id]: why } }));
export const useAsked = () => useStore((s) => s.asked);
export const addAsked = (vendor: string, people: number, on: string) => useStore.setState((s) => ({ asked: [{ vendor, on, how: "Email", people }, ...s.asked] }));

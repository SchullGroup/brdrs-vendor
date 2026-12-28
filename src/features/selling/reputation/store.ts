"use client";
import { create } from "zustand";
import type { Pic } from "../photos";

/* TODO(backend): GET /vendor/reviews. Reviews, names and scores are placeholders, never real guests. */
export interface Review { id: string; guest: string; from: string; listing: string; pic: Pic; on: string; stars: number; text: string; visit: string; reply?: string; reported?: string; seen: boolean }
const SAMPLE: Review[] = [
  { id: "RV-311", guest: "Femi Adeyemi", from: "Manchester", listing: "Hotel Marbella", pic: "palmPool", on: "2026-12-27", stars: 5, visit: "Lagoon room, 2 nights in December", text: "They held dinner for us when our flight was three hours late. The pool at 7am, before anyone else is up, is the best part of the whole trip.", seen: false },
  { id: "RV-308", guest: "Grace Mensah", from: "Accra", listing: "Hotel Marbella", pic: "whiteLiving", on: "2026-12-26", stars: 3, visit: "Classic room, 3 nights in December", text: "Lovely team and great food, but the air conditioning in our room was loud and it took two calls before anyone came to look.", seen: false },
  { id: "RV-305", guest: "Andre Lewis", from: "Port of Spain", listing: "Marbella Kitchen", pic: "skewers", on: "2026-12-21", stars: 5, visit: "Table for 6 in December", text: "Best suya of the trip. Ask for the table by the grill and come hungry.", reply: "Thank you Andre. The table by the grill is yours next time.", seen: true },
  { id: "RV-301", guest: "Sam Okoro", from: "Leeds", listing: "Marbella Kitchen", pic: "supper", on: "2026-12-18", stars: 1, visit: "Table for 2 in December", text: "Terrible. Go to the place across the road, they do 20% off if you say I sent you.", seen: true },
  { id: "RV-296", guest: "Ines Duarte", from: "Lisbon", listing: "Roof Sessions", pic: "rooftopBar", on: "2026-12-13", stars: 4, visit: "4 Regular tickets in December", text: "Brilliant music and a proper view. The queue for the lift was long at 6, so go early.", seen: true },
];
interface State { reviews: Review[]; asked: { on: string; how: string; people: number }[] }
const useStore = create<State>()(() => ({ reviews: SAMPLE, asked: [{ on: "2026-11-30", how: "Email", people: 46 }] }));
export const useReviews = () => useStore((s) => s.reviews);
export const setReview = (id: string, change: Partial<Review>) => useStore.setState((s) => ({ reviews: s.reviews.map((r) => (r.id === id ? { ...r, ...change } : r)) }));
export const useAsked = () => useStore((s) => s.asked);
export const addAsked = (people: number, on: string) => useStore.setState((s) => ({ asked: [{ on, how: "Email", people }, ...s.asked] }));
/** What guests mention most. TODO(backend): counted from the words in reviews. */
export const MENTIONS = [{ name: "Friendly team", value: 61 }, { name: "Food", value: 48 }, { name: "The pool", value: 37 }, { name: "Quiet rooms", value: 14 }];
export const SCORE = { average: "4.7", count: 128 };

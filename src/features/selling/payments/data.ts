"use client";
import { create } from "zustand";

/* TODO(backend): GET /vendor/payments/transactions and /payouts. Amounts, fees, people and dates are placeholders.
   The fee is an amount the server sends for each booking. Never work out a percentage here or hardcode one. */
export type EarningState = "held" | "scheduled" | "paid" | "failed" | "disputed";
export interface Earning { ref: string; guest: string; what: string; on: string; total: number; fee: number; back: number; state: EarningState; release: string; payout?: string }
export const EARNINGS: Earning[] = [
  { ref: "HM-2090", guest: "Priya Nair", what: "Corner suite, 3 nights", on: "2026-12-28", total: 1530000, fee: 138000, back: 0, state: "held", release: "2027-01-02" },
  { ref: "HM-2088", guest: "Leah Marchand", what: "Classic room, 2 nights", on: "2026-12-28", total: 495000, fee: 46500, back: 0, state: "held", release: "2027-01-01" },
  { ref: "HM-2083", guest: "Joel Baptiste", what: "Lagoon room, 4 nights", on: "2026-12-30", total: 1320000, fee: 119000, back: 0, state: "held", release: "2027-01-05" },
  { ref: "HM-2089", guest: "Tunde Cole", what: "Table for 4, lunch", on: "2026-12-28", total: 80000, fee: 7600, back: 0, state: "scheduled", release: "2026-12-31", payout: "PO-1033" },
  { ref: "HM-2079", guest: "Chioma Eze", what: "Classic room, 2 nights", on: "2026-12-24", total: 495000, fee: 46500, back: 0, state: "scheduled", release: "2026-12-31", payout: "PO-1033" },
  { ref: "HM-2076", guest: "Marcus Hall", what: "Lagoon room, 1 night", on: "2026-12-23", total: 330000, fee: 29800, back: 82500, state: "scheduled", release: "2026-12-31", payout: "PO-1033" },
  { ref: "HM-2058", guest: "Zuri Daniels", what: "Corner suite, 2 nights", on: "2026-12-12", total: 1020000, fee: 92000, back: 0, state: "disputed", release: "" },
  { ref: "HM-2071", guest: "Andre Lewis", what: "Table for 6, dinner", on: "2026-12-19", total: 132000, fee: 12400, back: 0, state: "failed", release: "2026-12-24", payout: "PO-1032" },
  { ref: "HM-2069", guest: "Grace Mensah", what: "Classic room, 3 nights", on: "2026-12-17", total: 742500, fee: 67000, back: 0, state: "failed", release: "2026-12-24", payout: "PO-1032" },
  { ref: "HM-2061", guest: "Femi Adeyemi", what: "Lagoon room, 2 nights", on: "2026-12-14", total: 660000, fee: 59500, back: 0, state: "paid", release: "2026-12-17", payout: "PO-1031" },
  { ref: "HM-2055", guest: "Ines Duarte", what: "4 Regular tickets", on: "2026-12-11", total: 72000, fee: 6900, back: 0, state: "paid", release: "2026-12-17", payout: "PO-1031" },
];
/* TODO(copy): the line the server sends with every fee. */
export const FEE_NOTE = "Sample amounts. Your real fee is the one in your BRDRS agreement.";
export const yours = (e: Earning) => e.total - e.fee - e.back;
export const STATES: Record<EarningState, { name: string; tone: "good" | "warn" | "bad" | "info" | "plain" }> = {
  held: { name: "Held", tone: "plain" }, scheduled: { name: "Scheduled", tone: "info" }, paid: { name: "Paid", tone: "good" }, failed: { name: "Payout failed", tone: "bad" }, disputed: { name: "Disputed", tone: "warn" },
};
export const sum = (list: Earning[]) => list.reduce((n, e) => n + yours(e), 0);

export interface Dispute { id: string; ref: string; guest: string; what: string; amount: number; reason: string; words: string; opened: string; due: string; state: "answer" | "review" | "won" | "lost" | "accepted" }
interface State { fixed: boolean; disputes: Dispute[] }
const useStore = create<State>()(() => ({
  fixed: false,
  disputes: [
    { id: "DS-0031", ref: "HM-2058", guest: "Zuri Daniels", what: "Corner suite, 2 nights", amount: 1020000, reason: "Not as described", words: "The suite didn’t have the bath shown in the photos, and we were moved to another floor on the second night.", opened: "2026-12-20", due: "2027-01-04", state: "answer" },
    { id: "DS-0029", ref: "HM-2017", guest: "Owen Price", what: "Classic room, 1 night", amount: 247500, reason: "Charged twice", words: "My card shows two payments for the same night.", opened: "2026-12-08", due: "2026-12-22", state: "review" },
    { id: "DS-0024", ref: "HM-1980", guest: "Bisi Lawal", what: "2 Sunset seats", amount: 90000, reason: "Didn’t get what they paid for", words: "We say our seats were given away.", opened: "2026-11-14", due: "2026-11-28", state: "won" },
    { id: "DS-0019", ref: "HM-1902", guest: "Carl Benn", what: "Lagoon room, 2 nights", amount: 660000, reason: "Cancelled but not refunded", words: "I cancelled inside the free period.", opened: "2026-10-02", due: "2026-10-16", state: "lost" },
  ],
}));
export const useFixed = () => useStore((s) => s.fixed);
export const markFixed = () => useStore.setState({ fixed: true });
export const useDisputes = () => useStore((s) => s.disputes);
export const setDispute = (id: string, state: Dispute["state"]) => useStore.setState((s) => ({ disputes: s.disputes.map((d) => (d.id === id ? { ...d, state } : d)) }));

export interface Statement { id: string; month: string; bookings: number; total: number; fee: number; back: number; ready: boolean }
export const STATEMENTS: Statement[] = [
  { id: "2026-12", month: "2026-12-01", bookings: 41, total: 13480000, fee: 1214000, back: 330000, ready: false },
  { id: "2026-11", month: "2026-11-01", bookings: 36, total: 11060000, fee: 996000, back: 0, ready: true },
  { id: "2026-10", month: "2026-10-01", bookings: 29, total: 8725000, fee: 788000, back: 660000, ready: true },
  { id: "2026-09", month: "2026-09-01", bookings: 31, total: 9410000, fee: 851000, back: 120000, ready: true },
];

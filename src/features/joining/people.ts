"use client";
/* The people who can open an owner's businesses. BRDRS keeps the list; the demo has its own. */
import { useMemo } from "react";
import { usePeopleRows, type PeopleRow } from "@/lib/api/businesses";
import type { StaffRole } from "@/lib/api/staff";
import { LIVE } from "@/lib/live";
import { persisted } from "./persist";
import { PEOPLE, type Person, type Role } from "./together";

const store = persisted<{ list: Person[] }>("brdrs-people-1", { list: PEOPLE });
const ROLE = { OWNER: "owner", MANAGER: "manager", FRONT_DESK: "front-desk" } as const satisfies Record<StaffRole, Role>;
/** "front-desk" as BRDRS spells it, and nothing for no access. */
export const staffRole = (r: Role): StaffRole | null => (r === "none" ? null : r === "front-desk" ? "FRONT_DESK" : r === "owner" ? "OWNER" : "MANAGER");
const fromRow = (p: PeopleRow): Person => ({ ...p, roles: Object.fromEntries(Object.entries(p.roles).map(([id, r]) => [id, ROLE[r]])) });
/** `on`: only an owner may ask. */
export const usePeople: (on?: boolean) => Person[] = LIVE ? (on = true) => { const { data } = usePeopleRows(on); return useMemo(() => data?.people.map(fromRow) ?? [], [data]); } : () => store.use().list;
const change = (id: string, f: (p: Person) => Person) => store.set({ list: store.get().list.map((p) => (p.id === id ? f(p) : p)) });
export const setRole = (id: string, business: string, role: Role) => change(id, (p) => ({ ...p, roles: { ...p.roles, [business]: role } }));
export const invite = (name: string, email: string, roles: Record<string, Role>) => store.set({ list: [...store.get().list, { id: `p-${Date.now()}`, name, email, invited: true, roles }] });
export const removePerson = (id: string) => store.set({ list: store.get().list.filter((p) => p.id !== id) });
export const putBack = (person: Person) => store.set({ list: [...store.get().list.filter((p) => p.id !== person.id), person] });

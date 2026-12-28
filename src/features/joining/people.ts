"use client";
import { persisted } from "./persist";
import { PEOPLE, type Person, type Role } from "./together";

const store = persisted<{ list: Person[] }>("brdrs-people-1", { list: PEOPLE });
export const usePeople = () => store.use().list;
const change = (id: string, f: (p: Person) => Person) => store.set({ list: store.get().list.map((p) => (p.id === id ? f(p) : p)) });
export const setRole = (id: string, business: string, role: Role) => change(id, (p) => ({ ...p, roles: { ...p.roles, [business]: role } }));
export const invite = (name: string, email: string, roles: Record<string, Role>) => store.set({ list: [...store.get().list, { id: `p-${Date.now()}`, name, email, invited: true, roles }] });
export const removePerson = (id: string) => store.set({ list: store.get().list.filter((p) => p.id !== id) });
export const putBack = (person: Person) => store.set({ list: [...store.get().list.filter((p) => p.id !== person.id), person] });

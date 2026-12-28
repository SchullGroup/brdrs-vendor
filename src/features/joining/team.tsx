"use client";
import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { Avatar, Btn, Confirm, Field, Page, Select, Sheet, Status, Table } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useBusinesses, type Business } from "./businesses";
import { OwnerOnly } from "./owner-only";
import { invite, putBack, removePerson, setRole, usePeople } from "./people";
import { ROLES, type Person, type Role } from "./together";
import "./join.css";

export const Team = () => <OwnerOnly to="decide who can get in"><People /></OwnerOnly>;
const nameOf = (r: Role) => ROLES.find((x) => x.id === r)?.name ?? "";

function People() {
  const list = useBusinesses(), people = usePeople();
  const [asking, setAsking] = useState(false), [leaving, setLeaving] = useState<Person | null>(null);
  const change = (p: Person, b: Business, role: Role) => { setRole(p.id, b.id, role); toast(role === "none" ? `${p.name} can't open ${b.name} now` : `${p.name} is ${nameOf(role).toLowerCase()} at ${b.name}`); };
  const remove = () => { if (!leaving) return; const p = leaving; removePerson(p.id); setLeaving(null); toast(`${p.name} removed`, { label: "Undo", run: () => putBack(p) }); };
  return (
    <Page back={{ to: "/businesses", label: "Your businesses" }} title="People" intro="Who can open each business, and what they can do there. Access to one never gives access to another." actions={<Btn onClick={() => setAsking(true)}><UserPlus aria-hidden />Invite someone</Btn>}>
      <div className="j-flat j-grid"><Table<Person> label="People and what they can do in each business" rows={people} keyOf={(p) => p.id} columns={[
        { head: "Person", cell: (p) => <span className="flex items-center gap-4"><Avatar name={p.name} /><span className="min-w-0"><b>{p.name}</b><small>{p.invited ? "Invited, hasn't joined yet" : p.you ? "You" : p.email}</small></span></span> },
        ...list.map((b) => ({ head: b.name, cell: (p: Person) => p.you ? <span className="k-soft">Owner</span> : <select aria-label={`${p.name} at ${b.name}`} data-none={(p.roles[b.id] ?? "none") === "none" ? "" : undefined} value={p.roles[b.id] ?? "none"} onChange={(e) => change(p, b, e.target.value as Role)}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select> })),
        { head: "Remove", end: true, cell: (p) => (p.you ? null : <Btn kind="ghost" small onClick={() => setLeaving(p)}>Remove<span className="sr-only"> {p.name}</span></Btn>) },
      ]} /></div>
      <section className="max-w-3xl"><h2 className="k-h2 mb-2">What each role can do</h2><ul className="j-effects">{ROLES.filter((r) => r.can).map((r) => <li key={r.id}><b>{r.name}</b><p>{r.can}</p></li>)}</ul></section>
      <Invite open={asking} onClose={() => setAsking(false)} list={list} />
      <Confirm open={Boolean(leaving)} onClose={() => setLeaving(null)} title={`Remove ${leaving?.name ?? ""}?`} action={`Remove ${leaving?.name.split(" ")[0] ?? ""}`} danger onConfirm={remove}>They&apos;ll lose access to every business here. Bookings they handled stay where they are.</Confirm>
    </Page>
  );
}

/** TODO(backend): email the invitation. */
function Invite({ open, onClose, list }: { open: boolean; onClose: () => void; list: Business[] }) {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [roles, setRoles] = useState<Record<string, Role>>({}), [tried, setTried] = useState(false);
  const bad = { name: name.trim() ? undefined : "Add their name.", email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Add their email address.", roles: Object.values(roles).some((r) => r !== "none") ? undefined : "Give them a role in at least one business." };
  const close = () => { setTried(false); onClose(); };
  const send = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (bad.name || bad.email || bad.roles) return;
    invite(name.trim(), email.trim(), roles);
    toast(`Invitation sent to ${email.trim()}`);
    setName(""); setEmail(""); setRoles({}); close();
  };
  return (
    <Sheet side open={open} onClose={close} title="Invite someone">
      <form className="k-form" onSubmit={send} noValidate>
        <Field label="Their name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} error={tried ? bad.name : undefined} />
        <Field label="Their email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={tried ? bad.email : undefined} />
        <h3 className="k-legend mt-3">What can they do in each one?</h3>
        {list.map((b) => <Select key={b.id} label={b.name} value={roles[b.id] ?? "none"} onChange={(e) => setRoles((r) => ({ ...r, [b.id]: e.target.value as Role }))}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>)}
        {tried && bad.roles && <p role="alert" className="font-semibold text-(--bad)">{bad.roles}</p>}
        <div className="mt-3 flex items-center gap-3"><Btn type="submit">Send the invitation</Btn>{roles && Object.values(roles).includes("owner") && <Status tone="warn">Owners can remove you</Status>}</div>
      </form>
    </Sheet>
  );
}

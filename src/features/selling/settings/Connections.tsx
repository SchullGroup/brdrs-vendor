"use client";
import { useState } from "react";
import { Btn, Field, Lines, Notice, Page, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { useShow } from "../lib";
import { Confirm, Group, Ready, Sheet } from "../ui";

/* TODO(backend): real partners. The names are made up; no company has agreed to be listed. */
interface Link { id: string; name: string; what: string; state: "on" | "off" | "failed"; note?: string }
const CALENDARS: Link[] = [{ id: "marbella", name: "Hotel Marbella calendars", what: "2 calendars linked by iCal", state: "on" }, { id: "loft", name: "The Loft at Marbella calendars", what: "None linked yet", state: "off" }];
const SYSTEMS: Link[] = [
  { id: "rooms", name: "Sample Channel Manager", what: "Rooms, prices and bookings", state: "on", note: "Last checked today at 09:40" }, { id: "tables", name: "Example Table Book", what: "Tables and sittings", state: "failed", note: "It stopped accepting our sign-in yesterday" },
  { id: "tickets", name: "Placeholder Tickets", what: "Tickets and guest lists", state: "off" }, { id: "books", name: "Sample Accounts", what: "Sends statements to your accountant", state: "off" },
];
const SAY = { on: { name: "Connected", tone: "good" }, failed: { name: "Not working", tone: "bad" }, off: null } as const;
export function ConnectionsPage() {
  const show = useShow(), { vendor } = useMe(), [links, setLinks] = useState(show === "empty" ? SYSTEMS.map((s) => ({ ...s, state: "off" as Link["state"], note: undefined })) : SYSTEMS), [open, setOpen] = useState<Link | null>(show === "connect" ? SYSTEMS[2] : null), [code, setCode] = useState(""), [bad, setBad] = useState(false), [end, setEnd] = useState<Link | null>(null);
  const broken = links.filter((l) => l.state === "failed"), set = (id: string, change: Partial<Link>) => setLinks((all) => all.map((l) => (l.id === id ? { ...l, ...change } : l)));
  const connect = () => { if (!open) return; if (code.trim().length < 4) return setBad(true); set(open.id, { state: "on", note: "Connected just now" }); toast(`${open.name} connected`); setOpen(null); setCode(""); };
  return (
    <Ready what="connections" area="ACCOUNT">
      <Page title="Connections" intro="Link the tools you already use so bookings and prices match everywhere." actions={<Btn kind="soft" to="/settings/api-keys">API keys</Btn>}>
        {broken.map((b) => <Notice key={b.id} tone="bad" title={`${b.name} has stopped working`} actions={<Btn small kind="white" onClick={() => setOpen(b)}>Connect again</Btn>}>New bookings from there aren’t reaching BRDRS. Until it’s fixed, close dates by hand.</Notice>)}
        <Group title="Booking systems"><ul className="sell-docs">{links.map((l) => <li key={l.id} className="sell-doc"><div><b>{l.name}</b><small>{l.note ?? l.what}</small></div>{SAY[l.state] && <Status tone={SAY[l.state]!.tone}>{SAY[l.state]!.name}</Status>}{l.state === "off" ? <Btn small kind="ghost" onClick={() => { setBad(false); setOpen(l); }}>Connect</Btn> : <Btn small kind="soft" onClick={() => setEnd(l)}>Disconnect</Btn>}</li>)}</ul></Group>
        <Group title="Calendars" note="Each listing has its own iCal links."><ul className="sell-docs">{CALENDARS.map((c) => <li key={c.id} className="sell-doc"><div><b>{c.name}</b><small>{c.what}</small></div><Btn small kind="soft" to={`/listings/calendar?id=${c.id}`}>Open calendar</Btn></li>)}</ul></Group>
        <p className="k-soft">Use something that isn’t here? <KitLink className="sell-link" to="/help/contact?topic=other">Tell us which one</KitLink></p>
        <Sheet open={!!open} onClose={() => setOpen(null)} title={`Connect ${open?.name ?? ""}`} actions={<><Btn onClick={connect}>Allow and connect</Btn><Btn kind="soft" onClick={() => setOpen(null)}>Cancel</Btn></>}>
          <div className="k-form"><Lines rows={[{ label: "It can see", value: "Your listings, dates and bookings" }, { label: "It can change", value: "Prices and dates" }, { label: "It can’t see", value: "Payouts, bank details or messages" }]} /><Field label="Connection code" hint={`Find it in ${open?.name ?? "the other system"}, under its own settings.`} value={code} onChange={(e) => { setCode(e.target.value); setBad(false); }} error={bad ? "That code looks too short. Copy it again." : undefined} /><p className="k-soft text-sm">This links {vendor.name} only.</p></div>
        </Sheet>
        <Confirm open={!!end} onClose={() => setEnd(null)} danger title={`Disconnect ${end?.name ?? ""}?`} action="Disconnect" onConfirm={() => { if (end) { set(end.id, { state: "off", note: undefined }); toast(`${end.name} disconnected`); } setEnd(null); }}>Prices and dates stop updating between the two. Bookings you already have stay where they are.</Confirm>
      </Page>
    </Ready>
  );
}

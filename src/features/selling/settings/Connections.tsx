"use client";
import { useState } from "react";
import { Btn, Field, Lines, Notice, Page, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useAllFeeds } from "@/lib/api/calendar";
import { useCan, useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { useFeeds } from "../listings/calendar-store";
import type { Listing } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { plural, useShow } from "../lib";
import { Confirm, Group, Ready, Sheet } from "../ui";

/* Only in the demo, until there are real partners. The names are made up; no company has agreed to be listed. */
interface Link { id: string; name: string; what: string; state: "on" | "off" | "failed"; note?: string }
const SYSTEMS: Link[] = [
  { id: "rooms", name: "Sample Channel Manager", what: "Rooms, prices and bookings", state: "on", note: "Last checked today at 09:40" }, { id: "tables", name: "Example Table Book", what: "Tables and sittings", state: "failed", note: "It stopped accepting our sign-in yesterday" },
  { id: "tickets", name: "Placeholder Tickets", what: "Tickets and guest lists", state: "off" }, { id: "books", name: "Sample Accounts", what: "Sends statements to your accountant", state: "off" },
];
const SAY = { on: { name: "Connected", tone: "good" }, failed: { name: "Not working", tone: "bad" }, off: null } as const;
function Calendar({ l }: { l: Listing }) {
  const feeds = useFeeds(l.id), bad = feeds.filter((f) => f.state === "failed").length;
  return <li className="sell-doc"><div><b>{titleOf(l)}</b><small>{feeds.length ? `${plural(feeds.length, "calendar")} linked by iCal` : "None linked yet"}</small></div>{bad > 0 && <Status tone="bad">{bad === 1 ? "One isn’t working" : `${bad} aren’t working`}</Status>}<Btn small kind="soft" to={`/listings/calendar?id=${l.id}`}>Open calendar</Btn></li>;
}
export const ConnectionsPage = () => (LIVE ? <Calendars /> : <DemoConnections />);

const Linked = ({ dated, none = "Add a listing and its calendar shows up here." }: { dated: Listing[]; none?: string }) => <Group title="Calendars" note="Each listing has its own iCal links.">{dated.length ? <ul className="sell-docs">{dated.map((l) => <Calendar key={l.id} l={l} />)}</ul> : <p className="k-soft">{none}</p>}</Group>;
function Calendars() {
  const all = useAllFeeds(), keys = useCan()("ACCOUNT", "FULL"), listings = useListings(), dated = listings.filter((l) => l.kind !== "shop" && l.status !== "draft");
  return (
    <Ready what="connections" area="LISTING" level="EDIT" query={all}>
      <Page title="Connections" intro="Keep your dates in step with the other places you sell." actions={keys && <Btn kind="soft" to="/settings/api-keys">API keys</Btn>}>
        <Linked dated={dated} none={listings.some((l) => l.kind === "shop") ? "A shop’s stock isn’t booked by the day, so there’s no calendar to link." : undefined} />
        <p className="k-soft">Use something that isn’t here? <KitLink className="sell-link" to="/help/contact?topic=other">Tell us which one</KitLink></p>
      </Page>
    </Ready>
  );
}
function DemoConnections() {
  const show = useShow(), { vendor } = useMe(), dated = useListings().filter((l) => l.kind !== "shop" && l.status !== "draft"), sample = vendor.id === "v-1" ? SYSTEMS : SYSTEMS.map((s) => ({ ...s, state: "off" as Link["state"], note: undefined })), [links, setLinks] = useState(show === "empty" ? SYSTEMS.map((s) => ({ ...s, state: "off" as Link["state"], note: undefined })) : sample), [open, setOpen] = useState<Link | null>(show === "connect" ? SYSTEMS[2] : null), [code, setCode] = useState(""), [bad, setBad] = useState(false), [end, setEnd] = useState<Link | null>(null);
  const broken = links.filter((l) => l.state === "failed"), set = (id: string, change: Partial<Link>) => setLinks((all) => all.map((l) => (l.id === id ? { ...l, ...change } : l)));
  const connect = () => { if (!open) return; if (code.trim().length < 4) return setBad(true); set(open.id, { state: "on", note: "Connected just now" }); toast(`${open.name} connected`); setOpen(null); setCode(""); };
  return (
    <Ready what="connections" area="ACCOUNT">
      <Page title="Connections" intro="Link the tools you already use so bookings and prices match everywhere." actions={<Btn kind="soft" to="/settings/api-keys">API keys</Btn>}>
        {broken.map((b) => <Notice key={b.id} tone="bad" title={`${b.name} has stopped working`} actions={<Btn small kind="white" onClick={() => setOpen(b)}>Connect again</Btn>}>New bookings from there aren’t reaching BRDRS. Until it’s fixed, close dates by hand.</Notice>)}
        <Group title="Booking systems"><ul className="sell-docs">{links.map((l) => <li key={l.id} className="sell-doc"><div><b>{l.name}</b><small>{l.note ?? l.what}</small></div>{SAY[l.state] && <Status tone={SAY[l.state]!.tone}>{SAY[l.state]!.name}</Status>}{l.state === "off" ? <Btn small kind="ghost" onClick={() => { setBad(false); setOpen(l); }}>Connect</Btn> : <Btn small kind="soft" onClick={() => setEnd(l)}>Disconnect</Btn>}</li>)}</ul></Group>
        <Linked dated={dated} />
        <p className="k-soft">Use something that isn’t here? <KitLink className="sell-link" to="/help/contact?topic=other">Tell us which one</KitLink></p>
        <Sheet open={!!open} onClose={() => setOpen(null)} title={`Connect ${open?.name ?? ""}`} actions={<><Btn onClick={connect}>Allow and connect</Btn><Btn kind="soft" onClick={() => setOpen(null)}>Cancel</Btn></>}>
          <div className="k-form"><Lines rows={[{ label: "It can see", value: "Your listings, dates and bookings" }, { label: "It can change", value: "Prices and dates" }, { label: "It can’t see", value: "Payouts, bank details or messages" }]} /><Field label="Connection code" hint={`Find it in ${open?.name ?? "the other system"}, under its own settings.`} value={code} onChange={(e) => { setCode(e.target.value); setBad(false); }} error={bad ? "That code looks too short. Copy it again." : undefined} /><p className="k-soft text-sm">This links {vendor.name} only.</p></div>
        </Sheet>
        <Confirm open={!!end} onClose={() => setEnd(null)} danger title={`Disconnect ${end?.name ?? ""}?`} action="Disconnect" onConfirm={() => { if (end) { set(end.id, { state: "off", note: undefined }); toast(`${end.name} disconnected`); } setEnd(null); }}>Prices and dates stop updating between the two. Bookings you already have stay where they are.</Confirm>
      </Page>
    </Ready>
  );
}

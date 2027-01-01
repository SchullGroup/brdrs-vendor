"use client";
import { useState } from "react";
import { Btn, Empty, Field, FormAlert, Notice, Page, PickOne, Status, Toggle } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useCan } from "@/lib/api/me";
import { useApiKeyActions, useApiKeys, type ApiKeyScope } from "@/lib/api/settings";
import { formatLongDate } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { day, joined, TODAY, uid, useShow } from "../lib";
import { Confirm, CopyBox, Ready, Sheet } from "../ui";

interface Key { id: string; name: string; can: string; end: string; made: string; used: string; off?: boolean }
type Ask = { name: string; can: "read" | "write"; sees: ApiKeyScope[] };
const SEES: { id: ApiKeyScope; title: string; note: string; short: string }[] = [
  { id: "listings", title: "Listings", note: "What you sell, with photos and prices", short: "listings" },
  { id: "dates", title: "Dates", note: "How many are left each day", short: "dates" },
  { id: "bookings", title: "Bookings", note: "With guests’ names, but never their email or phone number", short: "bookings" },
];

function useRealKeys() {
  const query = useApiKeys(useCan()("ACCOUNT", "FULL")), { create, revoke } = useApiKeyActions();
  const keys = (query.data?.keys ?? []).map((k): Key => ({
    id: k.id, name: k.name, end: k.last4, off: !!k.revokedAt, made: formatLongDate(k.createdAt), used: k.lastUsedAt ? `Last used ${formatLongDate(k.lastUsedAt)}` : "Not used yet",
    can: `Can see ${joined(SEES.filter((s) => k.scopes.includes(s.id)).map((s) => s.short))}, can’t change anything`,
  }));
  return { query, keys, make: ({ name, sees }: Ask) => create({ name, scopes: sees }), revoke };
}

/* The demo's keys. Never a working one. */
const PLACEHOLDER = "SAMPLE-KEY-NOT-REAL-0000-0000-0000";
const CAN = { read: "Can look, can’t change anything", write: "Can look and make changes" };
const SAMPLE: Key[] = [{ id: "k1", name: "Our website", can: CAN.read, end: "0412", made: day("2026-10-04"), used: "Used today" }, { id: "k2", name: "Front desk screen", can: CAN.write, end: "7730", made: day("2026-08-19"), used: "Not used for 3 months" }];
function useSampleKeys() {
  const show = useShow(), [keys, setKeys] = useState(show === "empty" ? [] : SAMPLE);
  return {
    query: undefined, keys,
    make: async ({ name, can }: Ask) => { setKeys((k) => [{ id: uid(), name, can: CAN[can], end: "0000", made: day(TODAY), used: "Not used yet" }, ...k]); return PLACEHOLDER; },
    revoke: async (id: string): Promise<unknown> => setKeys((all) => all.map((k) => (k.id === id ? { ...k, off: true } : k))),
  };
}
const useKeys = LIVE ? useRealKeys : useSampleKeys;

export function ApiKeysPage() {
  const show = useShow(), { query, keys, make, revoke } = useKeys(), saving = useSaving(), [making, setMaking] = useState(show === "new" || show === "created");
  // Kept only while the sheet is open: once it closes, nobody can see it again.
  const [key, setKey] = useState(!LIVE && show === "created" ? PLACEHOLDER : ""), [name, setName] = useState(""), [can, setCan] = useState<Ask["can"]>("read"), [sees, setSees] = useState<ApiKeyScope[]>(["listings", "dates"]), [tried, setTried] = useState(false), [kill, setKill] = useState<Key | null>(null);
  const start = () => { setName(""); setCan("read"); setSees(["listings", "dates"]); setTried(false); saving.clear(); setMaking(true); }, close = () => { setMaking(false); setKey(""); };
  const create = () => { setTried(true); if (name.trim() && sees.length) void saving.run(async () => setKey(await make({ name: name.trim(), can, sees }))); };
  return (
    <Ready what="API keys" area="ACCOUNT" level="FULL" query={query}>
      <Page back={{ to: "/settings/connections", label: "Connections" }} title="API keys" intro="For a developer connecting your own website or system to BRDRS. Most businesses don’t need one." actions={keys.length > 0 && <Btn onClick={start}>Create key</Btn>}>
        {!keys.length ? <Empty mood="asleep" title="No keys yet" actions={<Btn onClick={start}>Create key</Btn>}>If your developer asks for a key, make it here and send it to them safely.</Empty>
          : <ul className="sell-docs">{keys.map((k) => <li key={k.id} className="sell-doc"><div><b>{k.name}</b><small>Ends in {k.end}. {k.can}. Made {k.made}</small></div><span className="k-soft text-[15px]">{k.off ? "" : k.used}</span>{k.off ? <Status>Revoked</Status> : <Btn small kind="ghost" onClick={() => { saving.clear(); setKill(k); }}>Revoke</Btn>}</li>)}</ul>}
        <Notice title="Treat a key like the key to your front door">Never put it in an email, a chat or the code of a web page. If you think someone else has it, revoke it here.</Notice>
        <Sheet open={making} onClose={close} title={key ? "Copy your key now" : "Create key"} actions={key ? <Btn onClick={close}>I’ve saved it</Btn> : <><Btn busy={saving.busy} onClick={create}>Create key</Btn><Btn kind="soft" onClick={close}>Cancel</Btn></>}>
          {key ? <div className="k-form"><Notice tone="warn" title="This is the only time you’ll see it">Keep it somewhere safe. If you lose it, revoke it and make another.</Notice><CopyBox label={LIVE ? "Your key" : "Your key (sample, it doesn’t work)"} text={key} />{LIVE && <CopyBox label="The address your developer sends it to" text={`${process.env.NEXT_PUBLIC_API_BASE_URL}/vendor/connect`} />}</div>
            : <div className="k-form"><Field label="What’s it for?" placeholder="Our website" hint="So you know which one to revoke later." maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? "Give it a name." : undefined} />
              {LIVE ? <><p className="k-legend">What it can see</p><div className="k-opts">{SEES.map((s) => <Toggle key={s.id} title={s.title} note={s.note} on={sees.includes(s.id)} onChange={(on) => setSees((all) => (on ? [...all, s.id] : all.filter((x) => x !== s.id)))} />)}</div><p className="k-soft text-sm">It can only look. Nothing on BRDRS changes with a key.</p>{tried && !sees.length && <Notice tone="bad" title="Turn on at least one" alert />}</>
                : <PickOne label="What it can do" value={can} onPick={setCan} items={[{ id: "read", title: "Look only", note: "See listings, dates and bookings" }, { id: "write", title: "Look and change", note: "Also update prices and dates" }]} />}
              <FormAlert message={saving.error} /></div>}
        </Sheet>
        <Confirm open={!!kill} onClose={() => setKill(null)} danger busy={saving.busy} title={`Revoke “${kill?.name ?? ""}”?`} action="Revoke key" onConfirm={async () => { if (kill && (await saving.run(() => revoke(kill.id)))) { setKill(null); toast("Key revoked"); } }}>Anything using it stops working straight away. You can’t undo this.{saving.error && <div className="mt-4"><FormAlert message={saving.error} /></div>}</Confirm>
      </Page>
    </Ready>
  );
}

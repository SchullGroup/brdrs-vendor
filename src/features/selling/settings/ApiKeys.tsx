"use client";
import { useState } from "react";
import { Btn, Empty, Field, Notice, Page, PickOne, Status } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { day, TODAY, uid, useShow } from "../lib";
import { Confirm, CopyBox, Ready, Sheet } from "../ui";

interface Key { id: string; name: string; can: "read" | "write"; end: string; made: string; used: string; off?: boolean }
/* Never a working key: the real one is made by the server and shown once. TODO(backend): POST /vendor/api-keys. */
const PLACEHOLDER = "SAMPLE-KEY-NOT-REAL-0000-0000-0000";
const SAMPLE: Key[] = [{ id: "k1", name: "Our website", can: "read", end: "0412", made: "2026-10-04", used: "Used today" }, { id: "k2", name: "Front desk screen", can: "write", end: "7730", made: "2026-08-19", used: "Not used for 3 months" }];
export function ApiKeysPage() {
  const show = useShow(), [keys, setKeys] = useState(show === "empty" ? [] : SAMPLE), [step, setStep] = useState<"form" | "key" | null>(show === "new" ? "form" : show === "created" ? "key" : null), [name, setName] = useState(""), [can, setCan] = useState<Key["can"]>("read"), [tried, setTried] = useState(false), [kill, setKill] = useState<Key | null>(null);
  const start = () => { setName(""); setCan("read"); setTried(false); setStep("form"); }, make = () => { if (!name.trim()) return setTried(true); setKeys((k) => [{ id: uid(), name: name.trim(), can, end: "0000", made: TODAY, used: "Not used yet" }, ...k]); setStep("key"); };
  return (
    <Ready what="API keys" area="ACCOUNT" level="FULL">
      <Page back={{ to: "/settings/connections", label: "Connections" }} title="API keys" intro="For a developer connecting your own website or system to BRDRS. Most businesses don’t need one." actions={keys.length > 0 && <Btn onClick={start}>Create key</Btn>}>
        {!keys.length ? <Empty mood="asleep" title="No keys yet" actions={<Btn onClick={start}>Create key</Btn>}>If your developer asks for a key, make it here and send it to them safely.</Empty>
          : <ul className="sell-docs">{keys.map((k) => <li key={k.id} className="sell-doc"><div><b>{k.name}</b><small>Ends in {k.end}. {k.can === "read" ? "Can look, can’t change anything" : "Can look and make changes"}. Made {day(k.made)}</small></div><span className="k-soft text-[15px]">{k.off ? "" : k.used}</span>{k.off ? <Status>Revoked</Status> : <Btn small kind="ghost" onClick={() => setKill(k)}>Revoke</Btn>}</li>)}</ul>}
        <Notice title="Treat a key like the key to your front door">Never put it in an email, a chat or the code of a web page. If you think someone else has it, revoke it here.</Notice>
        <Sheet open={step !== null} onClose={() => setStep(null)} title={step === "key" ? "Copy your key now" : "Create key"} actions={step === "key" ? <Btn onClick={() => setStep(null)}>I’ve saved it</Btn> : <><Btn onClick={make}>Create key</Btn><Btn kind="soft" onClick={() => setStep(null)}>Cancel</Btn></>}>
          {step === "key" ? <div className="k-form"><Notice tone="warn" title="This is the only time you’ll see it">Keep it somewhere safe. If you lose it, revoke it and make another.</Notice><CopyBox label="Your key (sample, it doesn’t work)" text={PLACEHOLDER} /></div>
            : <div className="k-form"><Field label="What’s it for?" placeholder="Our website" hint="So you know which one to revoke later." value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? "Give it a name." : undefined} /><PickOne label="What it can do" value={can} onPick={setCan} items={[{ id: "read", title: "Look only", note: "See listings, dates and bookings" }, { id: "write", title: "Look and change", note: "Also update prices and dates" }]} /></div>}
        </Sheet>
        <Confirm open={!!kill} onClose={() => setKill(null)} danger title={`Revoke “${kill?.name ?? ""}”?`} action="Revoke key" onConfirm={() => { setKeys((all) => all.map((k) => (k.id === kill?.id ? { ...k, off: true } : k))); setKill(null); toast("Key revoked"); }}>Anything using it stops working straight away. You can’t undo this.</Confirm>
      </Page>
    </Ready>
  );
}

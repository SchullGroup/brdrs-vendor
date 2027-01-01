"use client";

import { useState } from "react";
import { FileLink } from "@/components/file-link";
import { Group, Loaded } from "@/components/parts";
import { PrivateFiles, usePrivateFiles } from "@/components/settings/private-files";
import { TODAY } from "@/features/selling/lib";
import { Btn, Confirm, Field, FormAlert, Lines, Notice, Sheet } from "@/kit/kit";
import { useCan } from "@/lib/api/me";
import { useInsurance, useSaveInsurance, type Insurance as Policy } from "@/lib/api/settings";
import { formatDate } from "@/lib/format";
import { useSaving } from "@/lib/saving";

/** Liability insurance. Nobody has to have it, and only the owner sees it. */
export function Insurance() {
  const owner = useCan()("ACCOUNT", "FULL");
  const policy = useInsurance(owner);
  const [asking, setAsking] = useState<"change" | "remove" | null>(null);
  if (!owner) return null;

  return (
    <Group
      title="Insurance (optional)"
      note="Cover for accidents and damage. If you have it, add it and we’ll remind you before it runs out."
      action={policy.data && <Btn small kind="soft" onClick={() => setAsking("change")}>{policy.data.insured ? "Change insurance" : "Add insurance"}</Btn>}
    >
      <Loaded query={policy} what="your insurance">
        {(p) => (
          <>
            {p.insured ? (
              <>
                {p.expired && <div className="mb-4"><Notice tone="warn" title="This one has run out">Add the new policy when you have it.</Notice></div>}
                {!p.insurer && <div className="mb-4"><Notice title="Tell us who it’s with">You sent a certificate when you joined. Add the insurer, the policy number and when it runs out.</Notice></div>}
                <Lines
                  rows={[
                    ...(p.insurer ? [{ label: "Insurer", value: p.insurer }, { label: "Policy number", value: p.number }] : []),
                    ...(p.expiresOn ? [{ label: "Runs out", value: formatDate(p.expiresOn) }] : []),
                    { label: "Certificate", value: p.file ? <FileLink file={p.file} /> : "Not added" },
                  ]}
                />
                <div className="mt-4"><Btn small kind="ghost" onClick={() => setAsking("remove")}>Remove insurance</Btn></div>
              </>
            ) : (
              <p className="text-(--soft)">You haven’t added any.</p>
            )}
            <Sheet side open={asking === "change"} onClose={() => setAsking(null)} title={p.insured ? "Change insurance" : "Add insurance"}>
              <InsuranceForm policy={p} onDone={() => setAsking(null)} />
            </Sheet>
          </>
        )}
      </Loaded>
      <Remove open={asking === "remove"} onClose={() => setAsking(null)} />
    </Group>
  );
}

function InsuranceForm({ policy, onDone }: { policy: Policy; onDone: () => void }) {
  const save = useSaveInsurance();
  const { busy, error, run } = useSaving();
  const file = usePrivateFiles("vendorDocuments", 1);
  const [v, setV] = useState(() => (policy.insured ? { insurer: policy.insurer, number: policy.number, expiresOn: policy.expiresOn ?? "" } : { insurer: "", number: "", expiresOn: "" }));
  const [tried, setTried] = useState(false);
  const wrong = {
    insurer: v.insurer.trim().length < 2 ? "Add the insurer’s name." : "",
    number: v.number.trim() ? "" : "Add the policy number.",
    expiresOn: !v.expiresOn ? "Add the day it runs out." : v.expiresOn < TODAY ? "That day has passed. Add a policy that’s still running." : "",
  };
  const field = (key: keyof typeof v) => ({ value: v[key], error: tried ? wrong[key] : "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [key]: e.target.value }) });

  return (
    <form
      noValidate
      className="k-form gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setTried(true);
        if (Object.values(wrong).some(Boolean)) return;
        const saved = await run(async () => {
          const [sent] = await file.send();
          await save.mutateAsync({ insurer: v.insurer.trim(), number: v.number.trim(), expiresOn: v.expiresOn, ...(sent && { file: { name: sent.name, objectKey: sent.objectKey } }) });
        }, "Insurance saved");
        if (saved) onDone();
      }}
    >
      <Field label="Insurer" maxLength={120} {...field("insurer")} />
      <Field label="Policy number" maxLength={80} {...field("number")} />
      <Field label="Runs out on" type="date" min={TODAY} {...field("expiresOn")} />
      <PrivateFiles label={policy.insured && policy.file ? "New certificate (optional)" : "Certificate (optional)"} busy={busy} picked={file} />
      <FormAlert message={error} />
      <div className="k-acts">
        <Btn type="submit" busy={busy}>Save insurance</Btn>
        <Btn kind="soft" onClick={onDone}>Cancel</Btn>
      </div>
    </form>
  );
}

function Remove({ open, onClose }: { open: boolean; onClose: () => void }) {
  const save = useSaveInsurance();
  const { busy, error, run, clear } = useSaving();
  const close = () => { clear(); onClose(); };
  return (
    <Confirm open={open} onClose={close} danger busy={busy} title="Remove your insurance?" action="Remove it" onConfirm={async () => { if (await run(() => save.mutateAsync(null), "Insurance removed")) close(); }}>
      <p>We delete the details and the certificate. You can add it again whenever you like.</p>
      <div className="mt-4 empty:hidden"><FormAlert message={error} /></div>
    </Confirm>
  );
}

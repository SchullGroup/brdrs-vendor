"use client";

import { useState } from "react";
import { Group, Loaded } from "@/components/parts";
import { Btn, Field, FormAlert, Lines, Sheet, TextArea, Toggle } from "@/kit/kit";
import { useHouseRules, useSaveHouseRules, type HouseRules as Rules } from "@/lib/api/settings";
import { useSaving } from "@/lib/saving";

const times = { checkInFrom: "Check in from", checkOutBy: "Check out by", quietFrom: "Quiet from", quietUntil: "Quiet until" } as const;
const allowed = { children: "Children", pets: "Pets", smoking: "Smoking", parties: "Parties" } as const;
const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

/** The business's own rules. A stay carries its own, which is what guests read. */
export function HouseRules({ stays }: { stays: boolean }) {
  const rules = useHouseRules();
  const [open, setOpen] = useState(false);
  const none = rules.data && !Object.keys(rules.data).length;

  return (
    <Group
      title="House rules"
      note={stays ? "For your team, the same everywhere you are. Guests read the rules on each stay, which you set in Listings." : "For your team, the same everywhere you are. Guests don’t see these."}
      action={rules.data && <Btn small kind="soft" onClick={() => setOpen(true)}>{none ? "Add rules" : "Change rules"}</Btn>}
    >
      <Loaded query={rules} what="your house rules">
        {(r) => (
          <>
            {none ? (
              <p className="text-(--soft)">None yet.</p>
            ) : (
              <>
                <Lines
                  rows={[
                    ...keysOf(times).filter((k) => r[k]).map((k) => ({ label: times[k], value: r[k] })),
                    ...keysOf(allowed).filter((k) => r[k] !== undefined).map((k) => ({ label: allowed[k], value: r[k] ? "Allowed" : "Not allowed" })),
                  ]}
                />
                {r.other && <p className="mt-4 max-w-[60ch] leading-relaxed break-words whitespace-pre-line">{r.other}</p>}
              </>
            )}
            <Sheet side open={open} onClose={() => setOpen(false)} title="House rules">
              <RulesForm rules={r} stays={stays} onDone={() => setOpen(false)} />
            </Sheet>
          </>
        )}
      </Loaded>
    </Group>
  );
}

function RulesForm({ rules, stays, onDone }: { rules: Rules; stays: boolean; onDone: () => void }) {
  const save = useSaveHouseRules();
  const { busy, error, run } = useSaving();
  const [v, setV] = useState<Rules>({ children: true, pets: false, smoking: false, parties: false, ...rules });
  const [half, setHalf] = useState(false);

  return (
    <form
      noValidate
      className="k-form gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!v.quietFrom !== !v.quietUntil) return setHalf(true);
        // An empty box means no rule.
        const kept = Object.fromEntries(Object.entries(v).filter(([, value]) => value !== "")) as Rules;
        if (await run(() => save.mutateAsync(kept), "House rules saved")) onDone();
      }}
    >
      {stays && (
        <div className="k-two">
          {keysOf(times).map((k) => (
            <Field
              key={k}
              type="time"
              label={`${times[k]} (optional)`}
              value={v[k] ?? ""}
              error={half && (k === "quietFrom" || k === "quietUntil") && !v[k] ? "Add both quiet times, or neither." : ""}
              onChange={(e) => { setHalf(false); setV({ ...v, [k]: e.target.value }); }}
            />
          ))}
        </div>
      )}
      <div className="grid gap-3">
        {keysOf(allowed).map((k) => <Toggle key={k} title={allowed[k]} note={v[k] ? "Allowed" : "Not allowed"} on={!!v[k]} onChange={(on) => setV({ ...v, [k]: on })} />)}
      </div>
      <TextArea label="Anything else (optional)" rows={4} maxLength={2000} value={v.other ?? ""} onChange={(e) => setV({ ...v, other: e.target.value })} />
      <FormAlert message={error} />
      <div className="k-acts">
        <Btn type="submit" busy={busy}>Save rules</Btn>
        <Btn kind="soft" onClick={onDone}>Cancel</Btn>
      </div>
    </form>
  );
}

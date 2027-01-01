"use client";
import { useState } from "react";
import { Loaded } from "@/components/parts";
import { Btn, Field, FormAlert, Status, TextArea, Toggle } from "@/kit/kit";
import { useMe } from "@/lib/api/me";
import { useAway, useSaveAway, type Away } from "@/lib/api/messages";
import { useSaving } from "@/lib/saving";
import { addDays, TODAY } from "../lib";
import { Group } from "../ui";
import { dayOf, startOf } from "./zone";

/** Answers guests by itself while nobody is there. */
export function AwayMessage() {
  const query = useAway();
  return <Loaded query={query} what="your away message">{(away) => <Form key={JSON.stringify(away)} away={away} />}</Loaded>;
}
function Form({ away }: { away: Away }) {
  const { timezone } = useMe().vendor, saved = { on: away.on, text: away.text, from: dayOf(away.from, timezone), until: away.until ? addDays(dayOf(away.until, timezone), -1) : "" };
  const [draft, setDraft] = useState(saved), [tried, setTried] = useState(false), save = useSaveAway(), { busy, error, run } = useSaving();
  const set = (change: Partial<typeof saved>) => setDraft({ ...draft, ...change }), changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const late = !!draft.from && !!draft.until && draft.until < draft.from, gone = draft.on && !!draft.until && draft.until < TODAY, empty = draft.on && !draft.text.trim();
  const state = !away.on || (saved.until && saved.until < TODAY) ? undefined : saved.from > TODAY ? "Planned" : "On now";
  const submit = () => {
    if (late || gone || empty) return setTried(true);
    void run(() => save.mutateAsync({ on: draft.on, text: draft.text.trim(), from: draft.from ? startOf(draft.from, timezone) : null, until: draft.until ? startOf(addDays(draft.until, 1), timezone) : null }), "Away message saved");
  };
  return (
    <Group title="Away message" note="We send it once a day at most to each guest who writes while nobody has answered." action={state && <Status tone={state === "On now" ? "good" : "info"}>{state}</Status>}>
      <div className="k-form max-w-2xl">
        <Toggle title="Answer for me while I’m away" on={draft.on} onChange={(on) => set({ on })} />
        {draft.on && <>
          <TextArea label="Message" hint="{first name} and {booking} are filled in for you." maxLength={1000} value={draft.text} error={tried && empty ? "Write the message." : undefined} onChange={(e) => set({ text: e.target.value })} />
          <div className="k-two items-start"><Field label="First day away" type="date" hint="Leave empty to start now." value={draft.from} onChange={(e) => set({ from: e.target.value })} /><Field label="Last day away" type="date" hint="Leave empty to keep it on until you turn it off." min={draft.from || TODAY} value={draft.until} error={tried && late ? "End after it starts." : tried && gone ? "That day has gone." : undefined} onChange={(e) => set({ until: e.target.value })} /></div>
        </>}
        <FormAlert message={error} />
        {changed && <div className="k-acts"><Btn busy={busy} onClick={submit}>Save away message</Btn><Btn kind="soft" onClick={() => { setDraft(saved); setTried(false); }}>Cancel</Btn></div>}
      </div>
    </Group>
  );
}

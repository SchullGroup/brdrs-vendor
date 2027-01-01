"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, CloudOff, Eye } from "lucide-react";
import { Btn, Empty, Notice, Page, Steps } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { useWholeListing } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { useParam, useShow } from "../lib";
import { Ready, Sheet } from "../ui";
import { useAutosave } from "./edits";
import { isOut, missingIn, problems, STEPS, type Listing } from "./model";
import { SaveLine, SaveTrouble } from "./Saving";
import { titleOf, useEditListing, useListing } from "./store";
import { ExperienceStep } from "./steps/experience";
import { LightStep } from "./steps/light";
import { StayStep } from "./steps/stay";
import { TravellerView } from "./Traveller";

const watchLine = (tell: () => void) => { addEventListener("online", tell); addEventListener("offline", tell); return () => { removeEventListener("online", tell); removeEventListener("offline", tell); }; };
const useOnline = () => useSyncExternalStore(watchLine, () => navigator.onLine, () => true);

export function SetupPage() {
  const id = useParam("id"), l = useListing(id), query = useWholeListing(id);
  if (l?.status === "removed") return <Page back={{ to: "/listings", label: "Listings" }} title={titleOf(l)}><Empty mood="asleep" title="This listing was taken down" actions={<Btn to={`/listings/manage?id=${l.id}`}>See why</Btn>}>It can’t be changed any more.</Empty></Page>;
  return <Ready what="this listing" area="LISTING" level="EDIT" query={query}>{l ? <Setup key={l.id} l={l} /> : <Page back={{ to: "/listings", label: "Listings" }} title="Set up a listing"><Empty mood="lost" title="We can’t find that draft" actions={<Btn to="/listings/new">Start a new listing</Btn>}>{LIVE ? "It may have been deleted, or belong to another business." : "It may have been deleted, or started in another browser."}</Empty></Page>}</Ready>;
}

function Setup({ l }: { l: Listing }) {
  const go = useKitGo(), steps = STEPS[l.kind], asked = useParam("step"), online = useOnline(), offline = useShow() === "offline" || !online;
  const at = Math.max(0, steps.findIndex((s) => s.id === (asked ?? l.step))), step = steps[at];
  const [saving, setSaving] = useState(false), [peek, setPeek] = useState(false), [tried, setTried] = useState(false);
  const { edit } = useEditListing(l.id), auto = useAutosave(l.id), [leaving, setLeaving] = useState<"" | "busy" | "stuck">("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), shown = useRef(step.id);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Moving between steps puts the reader on the new question.
  useEffect(() => { if (shown.current !== step.id) document.querySelector<HTMLElement>(".sell-ask h1")?.focus({ preventScroll: true }); shown.current = step.id; }, [step.id]);

  const set = (change: Partial<Listing>, later?: boolean) => {
    edit(change, later && isOut(l));
    setLeaving("");
    if (LIVE) return;
    setSaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaving(false), 500);
  };
  const leave = async () => {
    setLeaving("busy");
    if (await auto.saveNow()) go("/listings");
    else setLeaving("stuck");
  };
  const wrong = missingIn(l, step), left = problems(l);
  const open = (id: string) => {
    // Where they've got to only matters until it's sent, and saving it later would interrupt whoever is checking it.
    if (!LIVE || l.status === "draft" || l.status === "changes") edit({ step: id, seen: [...new Set([...l.seen, step.id])] });
    setTried(false);
    go(`/listings/setup?id=${l.id}&step=${id}`);
    scrollTo({ top: 0 });
  };
  const next = () => {
    // A step can be left unfinished, but say what's missing once before moving on.
    if (wrong.length && !tried) return setTried(true);
    open(steps[at + 1].id);
  };
  const last = at === steps.length - 1;
  const parts = { l, set, step: step.id, open, saveNow: auto.saveNow };
  return (
    <div className="k-page">
      <div className="sell-setup-top">
        {LIVE ? <Btn kind="soft" small busy={leaving === "busy"} onClick={leave}>Save and leave</Btn> : <Btn kind="soft" small to="/listings">Save and leave</Btn>}
        {LIVE ? <SaveLine auto={auto} offline={offline} note={isOut(l) && l.facts?.waiting && !l.facts.waiting.sent ? "not sent yet" : undefined} /> : <p role="status" className="saved" data-off={offline ? "" : undefined}>{offline ? <><CloudOff aria-hidden />You’re offline. Your changes are kept on this device.</> : saving ? "Saving…" : <><Check aria-hidden /><span>Saved{l.status === "live" && <span className="max-sm:hidden">, not sent yet</span>}</span></>}</p>}
        <Btn kind="ghost" small className="peek" onClick={() => setPeek(true)}><Eye aria-hidden className="size-4" />Preview</Btn>
      </div>
      <div className="sell-setup" data-last={last ? "" : undefined}>
        <nav className="sell-rail" aria-label="Setup steps">
          <p>{titleOf(l)}</p>
          <ol>{steps.map((s, i) => {
            const bad = missingIn(l, s).length > 0, seen = l.seen.includes(s.id) || (LIVE && isOut(l) && i < steps.length - 1);
            return <li key={s.id}><button type="button" aria-current={i === at ? "step" : undefined} onClick={() => open(s.id)} data-state={seen ? (bad ? "bad" : "done") : undefined}><i aria-hidden>{seen && !bad ? <Check /> : i + 1}</i>{s.name}{seen && <span className="sr-only">{bad ? ", needs something" : ", done"}</span>}</button></li>;
          })}</ol>
        </nav>
        <div className="form">
          <div className="bar"><Steps now={at + 1} names={steps.map((s) => s.name)} /></div>
          {LIVE && <SaveTrouble auto={auto} />}
          {leaving === "stuck" && auto.state !== "saved" && <Notice tone="warn" alert title="Your last change isn’t saved" actions={<Btn small kind="white" onClick={() => { auto.putBack(); go("/listings"); }}>Leave anyway</Btn>}>{auto.state === "refused" ? "If you leave now, it’s lost. The rest is saved." : "Wait for it to save, or leave and we’ll try again next time you open this listing here."}</Notice>}
          <div key={step.id} className="sell-stack">
            {l.kind === "stay" ? <StayStep {...parts} /> : l.kind === "experience" ? <ExperienceStep {...parts} /> : <LightStep {...parts} />}
          </div>
          {tried && wrong.length > 0 && <Notice tone="warn" alert title={wrong.length === 1 ? wrong[0] : "A few things are missing"} actions={<Btn small kind="white" onClick={() => open(steps[at + 1].id)}>Do it later</Btn>}>{wrong.length > 1 ? wrong.join(" ") : "You can carry on and come back to it."}</Notice>}
          {!last && (
            <div className="foot">
              {at > 0 && <Btn kind="soft" onClick={() => open(steps[at - 1].id)}>Back</Btn>}
              <Btn onClick={next}>Save and continue</Btn>
            </div>
          )}
          {last && <div className="foot"><Btn kind="soft" onClick={() => open(steps[at - 1].id)}>Back</Btn>{left.length > 0 && <span className="k-soft">Fix {left.length === 1 ? "one thing" : `${left.length} things`} to send it.</span>}</div>}
        </div>
        <aside className="view" aria-label="How travellers will see it"><p>As travellers see it</p><div className="sell-phone"><div className="scroll" tabIndex={0} role="region" aria-label="Preview"><TravellerView l={l} /></div></div></aside>
      </div>
      <Sheet open={peek} onClose={() => setPeek(false)} title="As travellers see it"><div className="sell-phone mx-auto"><TravellerView l={l} /></div></Sheet>
    </div>
  );
}

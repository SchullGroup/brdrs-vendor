"use client";
import { useState, type FormEvent } from "react";
import { redirect, useRouter, useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { Btn, Drop, Field, Loading, Notice, Outcome, Steps, Tabs, TextArea } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { downloadCsv } from "@/lib/csv";
import { LIVE } from "@/lib/live";
import { FIELDS, guess, parseCsv, SAMPLE_CSV, TEMPLATE, toRows, wrongWith, type FieldId, type Matches, type Row } from "./csv";
import { CONTACT } from "./data";
import { JoinTop, useFreshPage } from "./parts";

const STEPS = ["Your file", "Your columns", "Check them", "Done"];
interface Sheet { name: string; head: string[]; body: string[][] }
const read = (name: string, text: string): Sheet => { const [head = [], ...body] = parseCsv(text); return { name, head, body }; };
const SAMPLE = read("my-rooms.csv", SAMPLE_CSV);

/** For vendors BRDRS invites to bring a lot of listings at once. The file is read on the device; nothing is uploaded.
    TODO(backend): save the finished rows as draft listings. Until then only the demo has it. */
export const ImportListings = LIVE ? () => redirect("/join") : PracticeImport;
function PracticeImport() {
  const router = useRouter(), params = useSearchParams(), step = params.get("step") ?? "start", show = params.get("show");
  const [sheet, setSheet] = useState<Sheet>(SAMPLE), [match, setMatch] = useState<Matches>(() => guess(SAMPLE.head)), [edits, setEdits] = useState<Record<number, Partial<Row>>>({}), [out, setOut] = useState<number[]>([]);
  const rows = toRows(sheet.body, match).filter((r) => !out.includes(r.line)).map((r) => ({ ...r, ...edits[r.line] })), bad = rows.filter((r) => Object.keys(wrongWith(r, rows)).length), good = rows.length - bad.length;
  const go = (s: string) => router.push(`/join/import?step=${s}`);
  const load = (s: Sheet) => { setSheet(s); setMatch(guess(s.head)); setEdits({}); setOut([]); go("match"); };
  useFreshPage(step);
  const at = { start: 1, match: 2, check: 3, done: 4 }[step];
  return (
    <>
      <JoinTop><Btn kind="soft" small to="/join">Close</Btn></JoinTop>
      <main className="j-wrap grid flex-1 content-start gap-10 pt-2 pb-16">
        {at && at < 4 && <div className="max-w-md"><Steps now={at} names={STEPS} /></div>}
        {step === "help" ? <Assisted sent={show === "sent"} />
          : step === "match" ? <Match sheet={sheet} match={match} onMatch={setMatch} onBack={() => go("start")} onNext={() => go("check")} />
          : step === "check" ? <CheckRows rows={rows} bad={bad} good={good} onEdit={(line, c) => setEdits((e) => ({ ...e, [line]: { ...e[line], ...c } }))} onLeave={(line) => { setOut((o) => [...o, line]); toast(`Row ${line} left out`, { label: "Undo", run: () => setOut((o) => o.filter((x) => x !== line)) }); }} onBack={() => go("match")} onDone={() => go("done")} />
          : step === "done" ? <Finished good={good} left={bad} />
          : <Start onLoad={load} first={show} />}
      </main>
    </>
  );
}

function Start({ onLoad, first }: { onLoad: (s: Sheet) => void; first: string | null }) {
  const [wrong, setWrong] = useState<{ title: string; fix: string } | null>(first === "wrong-file" ? { title: "That's not a CSV file", fix: "Open it in your spreadsheet app, choose Save as or Download, pick CSV, and add that one." } : first === "empty" ? { title: "There are no listings in that file", fix: "We found the column names but no rows under them. Check you picked the right sheet." } : null);
  const take = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { setWrong({ title: "That's not a CSV file", fix: "Open it in your spreadsheet app, choose Save as or Download, pick CSV, and add that one." }); return; }
    const sheet = read(file.name, await file.text());
    if (!sheet.body.length) { setWrong({ title: "There are no listings in that file", fix: "We found nothing under the column names. Check you picked the right sheet." }); return; }
    onLoad(sheet);
  };
  return (
    <>
      <header className="grid max-w-4xl gap-5"><h1 className="j-h2 text-[clamp(38px,6vw,80px)]! outline-0" tabIndex={-1}>Bring them all at once</h1><p className="j-lead">One row for each room, trip or table. Use the spreadsheet you already keep, or start from ours.</p></header>
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[7fr_5fr]">
        <section className="grid content-start gap-5"><h2 className="k-h2">What goes in it</h2>
          <div className="j-sheet" tabIndex={0} role="region" aria-label="Template preview"><table><thead><tr>{TEMPLATE[0].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{TEMPLATE.slice(1).map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table></div>
          <p className="k-soft leading-relaxed">Name, town and price are the only ones we need. Photos come later, one listing at a time.</p>
          <div><Btn kind="soft" onClick={() => { downloadCsv("brdrs-listings-template.csv", TEMPLATE[0], TEMPLATE.slice(1)); toast("Template downloaded"); }}><Download aria-hidden />Download the template</Btn></div></section>
        <section className="grid content-start gap-5"><h2 className="k-h2">Add yours</h2>{wrong && <Notice tone="bad" title={wrong.title} alert>{wrong.fix}</Notice>}
          <Drop label="Choose your spreadsheet" hint="Saved as a CSV file" accept=".csv,text/csv,.xlsx,.xls" onFiles={(f) => void take(f[0])} />
          <p className="j-cap mt-0!">Only looking around? <button type="button" className="k-link -my-3 cursor-pointer py-3" onClick={() => onLoad(SAMPLE)}>Use a practice spreadsheet</button></p></section>
      </div>
      <p className="border-t border-(--line) pt-7 text-lg">Got a menu, a price list or a pile of photos instead? <KitLink to="/join/import?step=help" className="k-link">Send them to us and we&apos;ll type it up</KitLink></p>
    </>
  );
}

function Match({ sheet, match, onMatch, onBack, onNext }: { sheet: Sheet; match: Matches; onMatch: (m: Matches) => void; onBack: () => void; onNext: () => void }) {
  const [tried, setTried] = useState(false);
  const missing = FIELDS.filter((f) => f.must && match[f.id] === undefined), spare = sheet.head.filter((_, i) => !Object.values(match).includes(i));
  const pick = (id: FieldId, at: string) => { const next = { ...match }; if (at === "") delete next[id]; else { for (const f of FIELDS) if (next[f.id] === Number(at)) delete next[f.id]; next[id] = Number(at); } onMatch(next); };
  return (
    <form className="grid max-w-4xl gap-8" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing.length) onNext(); }}>
      <header className="j-title"><h1 tabIndex={-1}>Which column is which?</h1><p>We&apos;ve made a first guess from {sheet.name}. Change anything that looks wrong.</p></header>
      {tried && missing.length > 0 && <Notice tone="bad" alert title={`Choose a column for ${missing.map((f) => f.name.toLowerCase()).join(" and ")}`}>We can&apos;t make a listing without it.</Notice>}
      <ul className="j-map">{FIELDS.map((f) => {
        const at = match[f.id], examples = at === undefined ? "" : [...new Set(sheet.body.map((r) => r[at]).filter(Boolean))].slice(0, 3).join(", ");
        return <li key={f.id}><div className="min-w-0"><b>{f.name}</b><small>{examples ? `Such as ${examples}` : f.must ? `${f.note}. We need this one.` : `${f.note}. Fine to leave out.`}</small></div><div className="k-field" data-bad={tried && f.must && at === undefined ? "" : undefined}><select aria-label={`Your column for ${f.name}`} value={at ?? ""} onChange={(e) => pick(f.id, e.target.value)}><option value="">{f.must ? "Choose a column" : "Leave it out"}</option>{sheet.head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}</select></div></li>;
      })}</ul>
      {spare.length > 0 && <p className="k-soft">We won&apos;t bring over {spare.join(", ")}.</p>}
      <div className="k-acts"><Btn type="submit">Check my listings</Btn><Btn kind="soft" onClick={onBack}>Use another file</Btn></div>
    </form>
  );
}

function CheckRows({ rows, bad, good, onEdit, onLeave, onBack, onDone }: { rows: Row[]; bad: Row[]; good: number; onEdit: (line: number, c: Partial<Row>) => void; onLeave: (line: number) => void; onBack: () => void; onDone: () => void }) {
  const [tab, setTab] = useState<"bad" | "good">("bad"), [busy, setBusy] = useState(false), [draft, setDraft] = useState<Record<string, string>>({});
  const ready = rows.filter((r) => !bad.includes(r));
  if (busy) return <Loading>{`Bringing in ${good} ${good === 1 ? "listing" : "listings"}`}</Loading>;
  const save = (r: Row) => { const c = Object.fromEntries(Object.entries(draft).filter(([k]) => k.startsWith(`${r.line}:`)).map(([k, v]) => [k.split(":")[1], v.trim()])); onEdit(r.line, c as Partial<Row>); };
  return (
    <div className="grid gap-8">
      <header className="j-title"><h1 tabIndex={-1}>{bad.length ? `${good} ready, ${bad.length} to fix` : good === 1 ? "Your listing is ready" : `All ${good} are ready`}</h1><p>{bad.length ? "Fix them here, leave them out, or bring in the rest and come back to these." : `${good === 1 ? "It" : "They"}'ll arrive as ${good === 1 ? "a draft" : "drafts"}. Nothing goes live until you say so.`}</p></header>
      <Tabs label="Rows" value={tab} onPick={setTab} items={[{ id: "bad", name: "To fix", count: bad.length }, { id: "good", name: "Ready", count: good }]} />
      {tab === "bad" ? (bad.length ? <ul className="j-map max-w-4xl">{bad.map((r) => {
        const wrong = wrongWith(r, rows);
        return <li key={r.line} className="items-start!"><div className="min-w-0"><b>{r.name || "No name"}</b><small>Row {r.line}{r.city && `, ${r.city}`}</small></div>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); save(r); }}>{(Object.entries(wrong) as [FieldId, string][]).map(([id, why]) => <Field key={id} label={FIELDS.find((f) => f.id === id)?.name ?? ""} error={why} value={draft[`${r.line}:${id}`] ?? r[id]} onChange={(e) => setDraft((d) => ({ ...d, [`${r.line}:${id}`]: e.target.value }))} />)}<div className="k-acts"><Btn type="submit" kind="soft" small>Save the fix</Btn><Btn kind="ghost" small onClick={() => onLeave(r.line)}>Leave it out</Btn></div></form></li>;
      })}</ul> : <Notice tone="good" title="Nothing left to fix">Every row is ready to bring in.</Notice>)
        : <div className="j-sheet" tabIndex={0} role="region" aria-label="Listings that are ready"><table><thead><tr>{FIELDS.map((f) => <th key={f.id} scope="col">{f.name}</th>)}</tr></thead><tbody>{ready.map((r) => <tr key={r.line}>{FIELDS.map((f) => <td key={f.id} className="max-w-72 truncate">{r[f.id] || <span className="text-(--faint)">None</span>}</td>)}</tr>)}</tbody></table></div>}
      <div className="k-acts"><Btn disabled={!good} onClick={() => { setBusy(true); setTimeout(onDone, 1500); }}>{good === 1 ? (bad.length ? "Bring in the one that's ready" : "Bring it in") : bad.length ? `Bring in the ${good} that are ready` : `Bring in all ${good}`}</Btn><Btn kind="soft" onClick={onBack}>Back to columns</Btn></div>
    </div>
  );
}

function Finished({ good, left }: { good: number; left: Row[] }) {
  const save = () => { downloadCsv("brdrs-rows-to-fix.csv", FIELDS.map((f) => f.name), left.map((r) => FIELDS.map((f) => r[f.id]))); toast("Downloaded. Fix them and add the file again."); };
  return <Outcome mood="happy" title={`${good} ${good === 1 ? "listing is" : "listings are"} in`} actions={<><Btn to="/listings">See my drafts</Btn><Btn kind="soft" to="/join/import">Import another file</Btn></>} below={left.length > 0 && <div className="j-below"><Notice tone="warn" title={left.length === 1 ? "1 row still needs fixing" : `${left.length} rows still need fixing`} actions={<Btn kind="soft" small onClick={save}><Download aria-hidden />Download {left.length === 1 ? "that row" : "those rows"}</Btn>}>We left {left.length === 1 ? "it" : "them"} out. Download {left.length === 1 ? "it" : "them"}, fix {left.length === 1 ? "it" : "them"}, and add that file.</Notice></div>}>{good === 1 ? "It's a draft for now. Add a photo, then send it for review." : "They're drafts for now. Add a photo to each one, then send them for review together."}</Outcome>;
}

/** TODO(backend): upload the files and open a request for the BRDRS team. */
function Assisted({ sent }: { sent: boolean }) {
  const [files, setFiles] = useState<File[]>([]), [note, setNote] = useState(""), [tried, setTried] = useState(false), router = useRouter();
  const send = (e: FormEvent) => { e.preventDefault(); setTried(true); if (files.length) router.push("/join/import?step=help&show=sent"); };
  if (sent) return <Outcome mood="happy" title="Leave it with us" actions={<Btn to="/join">Done for now</Btn>}>We&apos;ll turn what you sent into draft listings and email you when they&apos;re ready to check. Nothing goes live until you&apos;ve seen it.</Outcome>;
  return (
    <form className="grid max-w-2xl gap-8" onSubmit={send} noValidate>
      <header className="j-title"><h1 tabIndex={-1}>Send it as it is</h1><p>Menus, price lists, screenshots, photos of a noticeboard. We&apos;ll type it up and you check it before anyone else sees it.</p></header>
      {tried && !files.length && <Notice tone="bad" title="Add at least one file" alert />}
      <Drop label="Choose your files" hint="Photos, PDFs or documents" multiple onFiles={setFiles} />
      <TextArea label="Anything we should know?" value={note} onChange={(e) => setNote(e.target.value)} hint="Prices that have changed, things you no longer offer…" />
      <div className="k-acts"><Btn type="submit">Send them to BRDRS</Btn><Btn kind="soft" to="/join/import">Use a spreadsheet instead</Btn><a href={CONTACT} className="k-link px-2">Ask a question</a></div>
    </form>
  );
}

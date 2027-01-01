"use client";
import { useState } from "react";
import { FileLink } from "@/components/file-link";
import { PrivateFiles, usePrivateFiles } from "@/components/settings/private-files";
import { Btn, Field, FormAlert, Lines, Notice, Page, PickOne, Status, TextArea, Timeline } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { useBookingList } from "@/lib/api/bookings";
import { hasCode } from "@/lib/api/client";
import { useCan, useMe } from "@/lib/api/me";
import { useEarnings } from "@/lib/api/payments";
import { usePauseActions, usePauseStatus, type LeaveReason, type PauseStatus } from "@/lib/api/settings";
import { formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { addDays, longDay, plural, TODAY, useShow } from "../lib";
import { sum } from "../payments/data";
import { Group, Ready, Split } from "../ui";
import { endBreak, takeBreak, useBreak } from "./store";

const WHY: { id: LeaveReason; title: string }[] = [{ id: "quiet", title: "Not enough bookings" }, { id: "cost", title: "It costs too much" }, { id: "hard", title: "It’s too much work" }, { id: "shut", title: "The business is closing" }, { id: "other", title: "Something else" }];

interface Standing {
  done: "paused" | "closing" | null; since: string; until: string; closesOn?: string;
  /** What has to finish before it can leave. Empty until we know. */
  left: Pick<PauseStatus["leaving"], "bookings" | "cases" | "money"> | null; blocked: boolean;
  pause: (until: string) => Promise<unknown>; open: () => Promise<unknown>; leave: (input: { name: string; password: string; reason: LeaveReason; note?: string }) => Promise<unknown>;
}

function RealClose() {
  const query = usePauseStatus(useCan()("ACCOUNT", "FULL")), actions = usePauseActions(), s = query.data;
  return (
    <Ready what="account settings" area="ACCOUNT" level="FULL" query={query}>
      {s && (s.by === "BRDRS" ? <Stopped status={s} answer={actions.answer} /> : <Choose
        done={s.state === "open" ? null : s.state} since={s.since ? formatLongDate(s.since) : ""} until={s.until ?? ""} closesOn={s.closesOn ?? undefined} left={s.leaving} blocked={!s.leaving.clear}
        pause={(until) => actions.pause(until || undefined)} open={actions.open}
        // Something came in while they were deciding: ask again, so the page says what.
        leave={(input) => actions.leave(input).catch((error) => { if (hasCode(error, "NOT_CLEAR")) void query.refetch(); throw error; })}
      />)}
    </Ready>
  );
}

function SampleClose() {
  const show = useShow(), { vendor } = useMe(), saved = useBreak(vendor.id), ahead = { from: TODAY, page: 1, limit: 1 };
  const booked = useBookingList({ ...ahead, status: "CONFIRMED" }).data, asked = useBookingList({ ...ahead, status: "REQUESTED" }).data, earnings = useEarnings().data;
  const left = booked && asked && earnings ? { bookings: booked.pagination.total + asked.pagination.total, cases: 0, money: [{ currency: earnings.currency, amount: sum(earnings.earnings.filter((e) => e.state !== "PAID")) }] } : null;
  const keep = (state: "paused" | "closing", until = "") => { takeBreak(vendor.id, { state, until, since: TODAY }); scrollTo({ top: 0 }); };
  return (
    <Ready what="account settings" area="ACCOUNT" level="FULL">
      <Choose
        done={show === "paused" || show === "closing" ? show : (saved?.state ?? null)} since={longDay(saved?.since ?? TODAY)} until={saved ? saved.until : addDays(TODAY, 30)}
        left={left} blocked={show === "blocked" || (show !== "clear" && (!left || left.bookings > 0 || left.money[0].amount > 0))}
        pause={async (until) => keep("paused", until)} open={async () => endBreak(vendor.id)} leave={async () => keep("closing")}
      />
    </Ready>
  );
}
export const ClosePage = LIVE ? RealClose : SampleClose;

/** Pause everything, or close for good. No mascot: this is a serious page. */
function Choose({ done, since, until, closesOn, left, blocked, pause, open, leave }: Standing) {
  const show = useShow(), { vendor } = useMe(), { busy, error, run, clear } = useSaving(), [way, setWay] = useState<"pause" | "close" | null>(show === "close" || show === "blocked" ? "close" : null), [back, setBack] = useState(addDays(TODAY, 30));
  const [why, setWhy] = useState<LeaveReason | null>(null), [note, setNote] = useState(""), [typed, setTyped] = useState(""), [password, setPassword] = useState("");
  const pick = (next: "pause" | "close") => { clear(); setWay(next); };
  if (done) return (
    <Page narrow title={done === "paused" ? `${vendor.name} is paused` : `${vendor.name} is closing`} intro={done === "paused" ? "Travellers can’t find or book your listings. Bookings you already have still go ahead." : "Your listings are hidden. We’ll send anything we owe you before the account closes."} actions={<Status tone={done === "paused" ? "warn" : "bad"}>{done === "paused" ? "Paused" : "Closing"}</Status>}>
      <Timeline items={done === "paused" ? [{ title: "Paused", note: since, state: "done" }, { title: "Back on", note: until ? longDay(until) : "When you choose", state: "now" }] : [{ title: "You asked to close", note: since, state: "done" }, { title: "Last payout", note: "Once every booking is settled.", state: "now" }, { title: "Account closed", note: closesOn ? `${longDay(closesOn)}. You can change your mind until then.` : "You can change your mind until then." }]} />
      <FormAlert message={error} />
      <div className="k-acts"><Btn busy={busy} onClick={async () => { if (await run(open, done === "paused" ? "You’re back on BRDRS" : "Your account stays open")) setWay(null); }}>{done === "paused" ? "Turn back on now" : "Keep my account"}</Btn><Btn kind="soft" to="/payments/statements">Download statements</Btn></div>
    </Page>
  );
  const owed = left?.money.filter((m) => m.amount > 0) ?? [], say = (m: { currency: string; amount: number }) => formatMoney(m.amount, m.currency);
  const lines = [{ label: "Bookings still to come", value: left ? String(left.bookings) : "Checking…" }, ...(left?.cases ? [{ label: "Refunds and disputes still open", value: String(left.cases) }] : []), { label: "Money on its way to you", value: !left ? "Checking…" : owed.length ? owed.map(say).join(" and ") : left.money[0] ? say(left.money[0]) : "None" }];
  return (
    <Page title="Pause or close" intro={`This covers ${vendor.name} only. Your other businesses aren’t touched.`}>
      <Split aside={<Group title="Before you decide"><Lines rows={lines} /><p className="k-soft mt-4 leading-relaxed">Only want to stop one listing? <KitLink className="sell-link" to="/listings">Pause a listing</KitLink></p></Group>}>
        <PickOne label="Pause or close" value={way} onPick={pick} items={[{ id: "pause", title: "Pause for a while", note: "Hide everything and keep your reviews, photos and settings" }, { id: "close", title: "Close for good", note: "Take your listings down and end your account" }]} />
        {way === "pause" && <>
          <Field label="Turn back on" type="date" min={addDays(TODAY, 1)} value={back} onChange={(e) => setBack(e.target.value)} hint="We’ll do it for you on this day. Clear it to decide later." />
          <Notice title="Bookings you already have still go ahead">If you can’t host them, message each guest and cancel from the booking.</Notice>
          <FormAlert message={error} />
          <div className="k-acts"><Btn busy={busy} disabled={!!back && back <= TODAY} onClick={() => run(() => pause(back))}>Pause {vendor.name}</Btn></div>
        </>}
        {way === "close" && blocked && <Notice tone="warn" title={left?.bookings ? `You still have ${plural(left.bookings, "booking")} to come` : left?.cases ? "A refund or dispute is still open" : "We still owe you money"} actions={<>{left?.cases && !left.bookings ? <><Btn small kind="white" to="/payments/refunds">See refunds</Btn><Btn small kind="white" to="/payments/disputes">See disputes</Btn></> : <Btn small kind="white" to="/bookings">See bookings</Btn>}<Btn small kind="soft" onClick={() => pick("pause")}>Pause instead</Btn></>}>{left?.bookings ? "Host them or cancel them first." : left?.cases ? "It has to be settled first." : "It has to reach you first."} You can close as soon as the last one is finished and paid.</Notice>}
        {way === "close" && !blocked && <>
          <Group title="Why are you leaving?"><PickOne label="Why are you leaving?" value={why} onPick={setWhy} items={WHY} /></Group>
          {why && why !== "shut" && why !== "other" && <Notice title="Can we help first?" actions={<Btn small kind="white" to="/help/contact?topic=account">Talk to us</Btn>}>{why === "quiet" ? "The partner team can look at your listing with you." : why === "cost" ? "Tell us what doesn’t add up and we’ll go through it." : "We can help you set up calendars and saved replies, so there’s less to do."}</Notice>}
          {LIVE && why && <TextArea label="Anything you’d like us to know (optional)" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}
          <Notice tone="bad" title="Your listings, photos and saved replies are deleted">Reviews stay on record but no one can see them. Download your statements before you go.</Notice>
          <Field label={`Type ${vendor.name} to confirm`} value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          {LIVE && <Field label="Your password" type="password" autoComplete="current-password" hint="So we know it’s you." value={password} onChange={(e) => setPassword(e.target.value)} />}
          <FormAlert message={error} />
          <div className="k-acts"><Btn kind="danger" busy={busy} disabled={!why || typed.trim().toLowerCase() !== vendor.name.toLowerCase() || (LIVE && !password)} onClick={async () => { if (why && (await run(() => leave({ name: typed.trim(), password, reason: why, note: note.trim() || undefined })))) setPassword(""); }}>Close account</Btn><Btn kind="soft" onClick={() => pick("pause")}>Pause instead</Btn></div>
        </>}
      </Split>
    </Page>
  );
}

/** BRDRS paused it. Says why, and takes what they asked for. */
function Stopped({ status: { since, reason, answer: sent }, answer }: { status: PauseStatus; answer: ReturnType<typeof usePauseActions>["answer"] }) {
  const { vendor } = useMe(), { busy, error, run } = useSaving(), files = usePrivateFiles("vendorDocuments", 6), [text, setText] = useState(""), [tried, setTried] = useState(false);
  const send = async () => {
    setTried(true);
    if (files.files.length && (await run(async () => answer({ text: text.trim(), files: await files.send() }), "Sent. We’ll email you when we’ve looked at it"))) { setText(""); setTried(false); files.clear(); }
  };
  return (
    <Page narrow title={`BRDRS has paused ${vendor.name}`} intro="New bookings and payouts are off for now. Bookings you already have still go ahead." actions={<Status tone="bad">Paused</Status>}>
      <Notice tone="bad" title={since ? `Why we paused it on ${formatLongDate(since)}` : "Why we paused it"}>{reason}</Notice>
      {sent && <Group title="What you sent us" note={`On ${formatLongDate(sent.sentAt)}. We’ll email you when we’ve looked at it.`}>{sent.text && <p className="leading-relaxed whitespace-pre-line">{sent.text}</p>}<ul className="mt-3 grid gap-1">{sent.files.map((f, i) => <li key={i}><FileLink file={f} /></li>)}</ul></Group>}
      <Group title={sent ? "Send something else" : "Send us what we asked for"} note={sent ? "It takes the place of what you sent before." : undefined}>
        <div className="k-form">
          <TextArea label="Anything we should know (optional)" rows={4} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} />
          <PrivateFiles label="The papers we asked for" hint="PDF, PNG or JPEG, up to 10 MB each. Only our checking team sees them." busy={busy} picked={files} />
          <FormAlert message={error || (tried && !files.files.length ? "Add the paper we asked for." : "")} />
          <div className="k-acts"><Btn busy={busy} onClick={send}>Send to BRDRS</Btn><Btn kind="soft" to="/help/contact?topic=account">Talk to us</Btn></div>
        </div>
      </Group>
    </Page>
  );
}

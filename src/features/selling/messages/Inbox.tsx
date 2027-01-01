"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, Flag, ImagePlus, MessageSquareText, SendHorizontal, UserRoundPen, X } from "lucide-react";
import { Avatar, Btn, Empty, Loading, Notice, Page, PickOne, Pills, RowLink, SearchBox, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { ApiError, errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import { useAssign, useMarkRead, useQuestions, useTeam, type Attachment } from "@/lib/api/messages";
import { LIVE } from "@/lib/live";
import { tap } from "@/lib/saving";
import { useParam, useShow } from "../lib";
import { PICS, shrink } from "../photos";
import { Photo, Ready, Sheet } from "../ui";
import { Questions } from "./Questions";
import { fill, readChat, useArchiveChat, useInbox, useOpenChat, useReplies, useSend, useThread, type Chat, type Which } from "./store";

const aboutOf = (c: Chat) => [c.about, c.when].filter(Boolean).join(". ");
const last = (c: Chat): Chat["messages"][number] | undefined => c.messages[c.messages.length - 1];
/** Phone numbers, emails and "transfer" talk usually mean someone is being taken off BRDRS. */
const leaves = (text: string) => /[\w.]+@[\w.]+\.\w|(\+?\d[\s-]?){9,}|bank transfer|whats ?app/i.test(text);

export function MessagesPage() {
  return useParam("view") === "questions" && LIVE ? <Questions /> : <Inbox />;
}

function Inbox() {
  const show = useShow(), picked = useParam("with"), [first, setFirst] = useState<string | null>(null), team = useTeam();
  const [find, setFind] = useState(""), [which, setWhich] = useState<Which>("all"), inbox = useInbox(which, find), chats = show === "empty" ? [] : inbox.chats;
  const asked = useQuestions(true, 1).data?.waiting ?? 0;
  // Beside the list there's room for a conversation. It stays put when a newer one arrives, so nobody's reply ends up with the wrong guest.
  if (LIVE && !picked && !first && chats.length && matchMedia("(min-width:1024px)").matches) setFirst(chats[0].ref);
  const now = picked ?? first, booking = useParam("booking"), { chat, loading, error, again } = useOpenChat(now, booking);
  const open = show === "empty" ? undefined : (chat ?? (LIVE ? chats.find((c) => c.ref === now) : undefined)), shown = open ?? (now || LIVE ? undefined : chats[0]);
  const questions = LIVE && <Btn kind="soft" to="/messages?view=questions">Questions{asked > 0 && ` (${asked})`}</Btn>;
  if (show === "empty" || (inbox.none && !picked)) return <Ready what="your messages" area="BOOKINGS" query={inbox.query}><Page title="Messages" actions={asked > 0 && questions}><Empty title="No messages yet" actions={<><Btn to="/messages/replies">Write saved replies</Btn><Btn kind="soft" to="/listings">Check your listings</Btn>{LIVE && <Btn kind="ghost" onClick={() => setWhich("archived")}>See archived</Btn>}</>}>When a guest asks something, it lands here. Get a few answers ready so you can reply in one tap.</Empty></Page></Ready>;
  return (
    <Ready what="your messages" area="BOOKINGS" query={inbox.query}>
      <Page title="Messages" actions={<>{questions}<Btn kind="soft" to="/messages/replies">Saved replies</Btn></>}>
        <div className="sell-chat" data-open={picked ? "" : undefined}>
          <div className="sell-chatlist">
            <SearchBox label="Find a guest or booking" value={find} onChange={setFind} />
            <Pills label="Show" value={which} onPick={setWhich} items={[{ id: "all", name: "All" }, { id: "unread", name: "Unread" }, ...(team.shared ? [{ id: "mine" as const, name: "Mine" }] : []), { id: "archived", name: "Archived" }]} />
            {chats.length ? <ul>{chats.map((c) => (
              <li key={c.ref}><KitLink to={`/messages?with=${c.ref}`} current={shown?.ref === c.ref}>
                <Avatar name={c.guest} />
                <span className="min-w-0"><b>{c.guest}</b><small>{aboutOf(c)}</small><span className="line" data-new={c.unread ? "" : undefined}>{last(c)?.me && "You: "}{last(c)?.text || "Photo"}</span></span>
                {c.unread > 0 && <em aria-label={`${c.unread} unread`}>{c.unread}</em>}
              </KitLink></li>
            ))}</ul> : <p className="k-soft px-2 py-8 text-center">{LIVE && find.trim() ? "No guest matches that." : which === "archived" ? "Nothing archived." : which === "unread" ? "You’re all caught up." : which === "mine" ? "Nobody has passed you a conversation." : "No guest matches that."}</p>}
            {inbox.more && <Btn small kind="soft" className="justify-self-center" busy={inbox.query.isFetchingNextPage} onClick={inbox.more}>Show more</Btn>}
          </div>
          {shown ? <Thread key={shown.ref} c={shown} failing={show === "failed"} /> : loading ? <Loading>Opening the conversation…</Loading> : <div className={`grid place-items-center ${now ? "" : "max-lg:hidden"}`}>{LIVE && !now ? <p className="k-soft">Pick a conversation to read it.</p> : <Closed error={error} again={again} booking={booking} />}</div>}
        </div>
      </Page>
    </Ready>
  );
}

/** Why there's no conversation to show. */
function Closed({ error, again, booking }: { error?: unknown; again?: () => void; booking: string | null }) {
  const code = error instanceof ApiError ? error.status : 404;
  if (code === 400 && booking) return <Empty mood="asleep" title="You can’t message this guest here" actions={<Btn to={`/bookings/details?id=${booking}`}>View booking</Btn>}>{errorMessage(error, "")}.</Empty>;
  if (code === 400 || code === 404) return <Empty mood="lost" title="We can’t find that conversation" actions={<Btn to="/messages">See all messages</Btn>}>The guest may have cancelled before writing.</Empty>;
  return <Empty mood="oops" title="We couldn’t open this conversation" actions={<Btn onClick={again}>Try again</Btn>}>Check your connection. Nothing you wrote has been lost.</Empty>;
}

function Thread({ c, failing }: { c: Chat; failing: boolean }) {
  const [text, setText] = useState(""), [pick, setPick] = useState(false), [photo, setPhoto] = useState<string | null>(null), [giving, setGiving] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null), list = useRef<HTMLOListElement>(null), { replies } = useReplies(), first = c.guest.split(" ")[0], me = useMe();
  const { messages, loading, unread, older, loadingOlder } = useThread(c), post = useSend(), read = useMarkRead().mutate, archive = useArchiveChat(), team = useTeam();
  useEffect(() => { if (!LIVE) readChat(c.ref); else if (unread && list.current?.getClientRects().length) read(c.ref); }, [c.ref, unread, read]);
  // Down to the newest, unless they've scrolled up to read. Older ones go in above without moving what's on screen.
  const newest = messages.at(-1), oldest = messages[0]?.id, below = useRef(0), seen = useRef(false), atEnd = useRef(true);
  useLayoutEffect(() => {
    const l = list.current;
    if (!l || !newest) return;
    if (!seen.current || newest.me || atEnd.current) l.scrollTop = l.scrollHeight;
    seen.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when there's a new one, not when it changes
  }, [newest?.id]);
  useLayoutEffect(() => { if (list.current && below.current) list.current.scrollTop = list.current.scrollHeight - below.current; below.current = 0; }, [oldest]);
  const [over, setOver] = useState(false);
  const attach = async (f?: File) => { if (f) try { setPhoto((await shrink(f)).src); } catch { toast("We couldn’t open that photo. Try a JPG or PNG."); } };
  const send = () => { if (!text.trim() && !photo) return; void post(c, text.trim(), photo ?? undefined, { fail: failing }); setText(""); setPhoto(null); box.current?.focus(); };
  const put = async (archived: boolean) => { if (await tap(() => archive(c.ref, archived))) toast(archived ? "Archived" : "Moved back to inbox", { label: "Undo", run: () => void tap(() => archive(c.ref, !archived)) }); };
  return (
    <section className="sell-thread" aria-label={`Conversation with ${c.guest}`} data-over={over ? "" : undefined} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); void attach(e.dataTransfer.files[0]); }}>
      <header>
        <KitLink to="/messages" className="sell-icon back"><ArrowLeft aria-hidden /><span className="sr-only">All messages</span></KitLink>
        {c.photo || c.pic ? <Photo src={c.photo ?? PICS[c.pic!]} className="k-thumb" /> : <Avatar name={c.guest} />}
        <div className="min-w-0"><h2>{c.guest}</h2><p>{aboutOf(c)}{c.assigned && `. ${c.assigned.id === me.user.id ? "You’re" : `${c.assigned.name} is`} answering`}</p></div>
        <Status tone={c.status === "Request" ? "warn" : c.status === "Finished" ? "plain" : "info"}>{c.status}</Status>
        <div className="k-acts">{c.status === "Request" ? <Btn small kind="white" to={`/bookings/request?id=${c.booking ?? c.ref}`}>Answer request</Btn> : c.booking && <Btn small kind="soft" to={`/bookings/details?id=${c.booking}`}>View booking</Btn>}{c.status !== "Request" && (!LIVE || c.booking) && <KitLink to={`/bookings/report?ref=${LIVE ? c.number : c.ref}`} className="sell-icon"><Flag aria-hidden /><span className="sr-only">Report {first}</span></KitLink>}{team.shared && <button type="button" className="sell-icon" aria-label="Choose who answers" title="Choose who answers" onClick={() => setGiving(true)}><UserRoundPen aria-hidden /></button>}<button type="button" className="sell-icon" aria-label={c.archived ? "Move back to inbox" : "Archive"} title={c.archived ? "Move back to inbox" : "Archive"} onClick={() => void put(!c.archived)}><Archive aria-hidden /></button></div>
      </header>
      <ol ref={list} tabIndex={0} aria-label="Messages" aria-busy={loading || undefined} onScroll={({ currentTarget: l }) => { atEnd.current = l.scrollHeight - l.scrollTop - l.clientHeight < 240; }} onLoadCapture={({ currentTarget: l }) => { if (atEnd.current) l.scrollTop = l.scrollHeight; }}>
        {older && <li className="none"><Btn small kind="soft" busy={loadingOlder} onClick={() => { const l = list.current!; below.current = l.scrollHeight - l.scrollTop; older(); }}>Show older messages</Btn></li>}
        {messages.map((m, i) => (
          <li key={m.id} data-me={m.me ? "" : undefined}>
            {(i === 0 || messages[i - 1].at !== m.at) && <time>{m.at}</time>}
            <div className="say"><span className="sr-only">{m.me ? "You" : first}: </span>{m.photo && <Photo src={m.photo} alt="Photo you sent" />}{m.files?.map((f, n) => <Sent key={n} file={f} from={m.me ? "you" : first} />)}{m.text}</div>
            {m.hidden && <small>{m.me ? `${first} can’t see phone numbers or emails until a booking is confirmed.` : "You’ll see phone numbers and emails once a booking is confirmed."}</small>}
            {m.state === "sending" && <small>Sending…</small>}
            {m.state === "failed" && <small data-bad>Not sent. {m.why && `${m.why.replace(/\.?$/, ".")} `}<button type="button" onClick={() => void post(c, m.text, m.photo, { again: m.id })}>Try again</button></small>}
          </li>
        ))}
        {!messages.length && <li className="none">{loading ? "Opening the conversation…" : `This is the start of your conversation with ${first}.`}</li>}
        <li aria-hidden />
      </ol>
      {c.closed ? <footer><Notice title={`You and ${first} can’t write to each other any more`}>{c.booking ? "If it’s about their booking, contact BRDRS and we’ll help." : "You can still read what was said."}</Notice></footer> : <footer>
        {leaves(text) && <Notice tone="warn" title="Keep payments and plans on BRDRS">If you take this booking elsewhere, neither of you is covered if something goes wrong. {c.hides ? `${first} can’t see phone numbers or emails until a booking is confirmed.` : "Sharing a number for the day itself is fine."}</Notice>}
        {photo && <div className="attached"><Photo src={photo} alt="Photo to send" /><button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X aria-hidden /></button></div>}
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <button type="button" className="sell-icon" aria-label="Use a saved reply" title="Saved replies" onClick={() => setPick(true)}><MessageSquareText aria-hidden /></button>
          <label className="sell-icon" title="Add a photo"><ImagePlus aria-hidden /><span className="sr-only">Add a photo</span><input type="file" accept="image/*" className="sr-only" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <textarea ref={box} aria-label={`Message ${first}`} placeholder={`Message ${first}`} rows={1} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button type="submit" className="send" aria-label="Send" disabled={!text.trim() && !photo}><SendHorizontal aria-hidden /></button>
        </form>
      </footer>}
      <Sheet open={pick} onClose={() => setPick(false)} title="Saved replies" actions={<Btn kind="soft" to="/messages/replies">Edit saved replies</Btn>}>
        {replies.length ? <div className="-mx-5 sm:-mx-6">{replies.map((r) => <RowLink key={r.id} title={r.name} note={fill(r.text, c)} onClick={() => { setText(fill(r.text, c)); setPick(false); setTimeout(() => box.current?.focus(), 50); }} />)}</div> : <p className="k-soft">You haven’t saved any yet. Write the answers you type every week once, then use them in one tap.</p>}
      </Sheet>
      {giving && <Give c={c} onClose={() => setGiving(false)} />}
    </section>
  );
}

/** A photo or file in a message. The address of a private one changes every few minutes, so a photo keeps the one it opened with. */
function Sent({ file, from }: { file: Attachment; from: string }) {
  const [shown] = useState(file.url), picture = file.type?.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(file.name);
  if (!file.url || !shown) return <i>{picture ? "A photo we can’t open. " : `${file.name} can’t be opened. `}</i>;
  return <a href={file.url} target="_blank" rel="noreferrer" className={picture ? undefined : "underline"}>{picture ? <Photo src={shown} alt={`Photo ${from} sent`} /> : file.name}</a>;
}

/** Hands a conversation to somebody on the team, so two people don't answer the same guest. */
function Give({ c, onClose }: { c: Chat; onClose: () => void }) {
  const { people } = useTeam(), me = useMe(), assign = useAssign(), now = c.assigned?.id === me.user.id ? me.staff.id : (people.find((p) => p.name === c.assigned?.name)?.id ?? null);
  const give = async (staffId: string) => { if (await tap(() => assign.mutateAsync({ id: c.ref, staffId: staffId === "anyone" ? null : staffId }), "Saved")) onClose(); };
  return (
    <Sheet open onClose={onClose} title="Who answers?">
      <p className="k-soft mb-4">Everyone on your team can still read it and reply.</p>
      <PickOne label="Who answers" value={c.assigned ? now : "anyone"} onPick={(id) => void give(id)} items={[{ id: "anyone", title: "Anyone" }, ...people.map((p) => ({ id: p.id, title: p.name }))]} />
    </Sheet>
  );
}

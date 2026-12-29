"use client";
import { useEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, Flag, ImagePlus, MessageSquareText, SendHorizontal, X } from "lucide-react";
import { Avatar, Btn, Empty, Loading, Notice, Page, Pills, RowLink, SearchBox, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useParam, useShow } from "../lib";
import { PICS, shrink } from "../photos";
import { Photo, Ready, Sheet } from "../ui";
import { archiveChat, dropMessage, fill, readChat, sendMessage, useChats, useNewChat, useReplies, type Chat } from "./store";

const last = (c: Chat): Chat["messages"][number] | undefined => c.messages[c.messages.length - 1];
/** Phone numbers, emails and "transfer" talk usually mean someone is being taken off BRDRS. */
const leaves = (text: string) => /[\w.]+@[\w.]+\.\w|(\+?\d[\s-]?){9,}|bank transfer|whats ?app/i.test(text);

export function MessagesPage() {
  const show = useShow(), picked = useParam("with"), all = useChats(), { chat: fresh, loading } = useNewChat(picked, useParam("booking"));
  const [find, setFind] = useState(""), [which, setWhich] = useState<"all" | "unread" | "archived">("all");
  const chats = (show === "empty" ? [] : all).filter((c) => (which === "archived" ? c.archived : !c.archived && (which === "all" || c.unread > 0)) && `${c.guest} ${c.about} ${c.ref}`.toLowerCase().includes(find.trim().toLowerCase()));
  const open = show === "empty" ? undefined : (all.find((c) => c.ref === picked) ?? fresh), shown = open ?? (picked ? undefined : chats[0]);
  if (show === "empty" || (!all.length && !picked)) return <Ready what="your messages" area="BOOKINGS"><Page title="Messages"><Empty title="No messages yet" actions={<><Btn to="/messages/replies">Write saved replies</Btn><Btn kind="soft" to="/listings">Check your listings</Btn></>}>When a guest asks something, it lands here. Get a few answers ready so you can reply in one tap.</Empty></Page></Ready>;
  return (
    <Ready what="your messages" area="BOOKINGS">
      <Page title="Messages" actions={<Btn kind="soft" to="/messages/replies">Saved replies</Btn>}>
        <div className="sell-chat" data-open={open || picked ? "" : undefined}>
          <div className="sell-chatlist">
            <SearchBox label="Find a guest or booking" value={find} onChange={setFind} />
            <Pills label="Show" value={which} onPick={setWhich} items={[{ id: "all", name: "All" }, { id: "unread", name: "Unread" }, { id: "archived", name: "Archived" }]} />
            {chats.length ? <ul>{chats.map((c) => (
              <li key={c.ref}><KitLink to={`/messages?with=${c.ref}`} current={shown?.ref === c.ref}>
                <Avatar name={c.guest} />
                <span className="min-w-0"><b>{c.guest}</b><small>{c.about}. {c.when}</small><span className="line" data-new={c.unread ? "" : undefined}>{last(c)?.me && "You: "}{last(c)?.text || "Photo"}</span></span>
                {c.unread > 0 && <em aria-label={`${c.unread} unread`}>{c.unread}</em>}
              </KitLink></li>
            ))}</ul> : <p className="k-soft px-2 py-8 text-center">{which === "archived" ? "Nothing archived." : which === "unread" ? "You’re all caught up." : "No guest matches that."}</p>}
          </div>
          {shown ? <Thread key={shown.ref} c={shown} failing={show === "failed"} /> : loading ? <Loading>Opening the conversation…</Loading> : <div className="grid place-items-center"><Empty mood="lost" title="We can’t find that conversation" actions={<Btn to="/messages">See all messages</Btn>}>The guest may have cancelled before writing.</Empty></div>}
        </div>
      </Page>
    </Ready>
  );
}

function Thread({ c, failing }: { c: Chat; failing: boolean }) {
  const [text, setText] = useState(""), [pick, setPick] = useState(false), [photo, setPhoto] = useState<string | null>(null);
  const end = useRef<HTMLLIElement>(null), box = useRef<HTMLTextAreaElement>(null), replies = useReplies(), first = c.guest.split(" ")[0];
  useEffect(() => { readChat(c.ref); }, [c.ref]);
  useEffect(() => { const list = end.current?.parentElement; if (list) list.scrollTop = list.scrollHeight; }, [c.messages.length]);
  const [over, setOver] = useState(false);
  const attach = async (f?: File) => { if (f) try { setPhoto((await shrink(f)).src); } catch { toast("We couldn’t open that photo. Try a JPG or PNG."); } };
  const send = () => { if (!text.trim() && !photo) return; sendMessage(c, text.trim(), photo ?? undefined, failing); setText(""); setPhoto(null); box.current?.focus(); };
  return (
    <section className="sell-thread" aria-label={`Conversation with ${c.guest}`} data-over={over ? "" : undefined} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); void attach(e.dataTransfer.files[0]); }}>
      <header>
        <KitLink to="/messages" className="sell-icon back"><ArrowLeft aria-hidden /><span className="sr-only">All messages</span></KitLink>
        {c.pic ? <Photo src={PICS[c.pic]} className="k-thumb" /> : <Avatar name={c.guest} />}
        <div className="min-w-0"><h2>{c.guest}</h2><p>{c.about}. {c.when}</p></div>
        <Status tone={c.status === "Request" ? "warn" : c.status === "Finished" ? "plain" : "info"}>{c.status}</Status>
        <div className="k-acts">{c.status === "Request" ? <Btn small kind="white" to={`/bookings/request?id=${c.booking ?? c.ref}`}>Answer request</Btn> : c.booking && <Btn small kind="soft" to={`/bookings/details?id=${c.booking}`}>View booking</Btn>}{c.status !== "Request" && <KitLink to={`/bookings/report?ref=${c.ref}`} className="sell-icon"><Flag aria-hidden /><span className="sr-only">Report {first}</span></KitLink>}<button type="button" className="sell-icon" aria-label={c.archived ? "Move back to inbox" : "Archive"} title={c.archived ? "Move back to inbox" : "Archive"} onClick={() => { archiveChat(c.ref, !c.archived); toast(c.archived ? "Moved back to inbox" : "Archived", { label: "Undo", run: () => archiveChat(c.ref, !!c.archived) }); }}><Archive aria-hidden /></button></div>
      </header>
      <ol tabIndex={0} aria-label="Messages">
        {c.messages.map((m, i) => (
          <li key={m.id} data-me={m.me ? "" : undefined}>
            {(i === 0 || c.messages[i - 1].at !== m.at) && <time>{m.at}</time>}
            <div className="say"><span className="sr-only">{m.me ? "You" : first}: </span>{m.photo && <Photo src={m.photo} alt="Photo you sent" />}{m.text}</div>
            {m.state === "sending" && <small>Sending…</small>}
            {m.state === "failed" && <small data-bad>Not sent. <button type="button" onClick={() => { dropMessage(c.ref, m.id); sendMessage(c, m.text, m.photo); }}>Try again</button></small>}
          </li>
        ))}
        {!c.messages.length && <li className="none">This is the start of your conversation with {first}.</li>}
        <li ref={end} aria-hidden />
      </ol>
      <footer>
        {leaves(text) && <Notice tone="warn" title="Keep payments and plans on BRDRS">If you take this booking elsewhere, neither of you is covered if something goes wrong. Sharing a number for the day itself is fine.</Notice>}
        {photo && <div className="attached"><Photo src={photo} alt="Photo to send" /><button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X aria-hidden /></button></div>}
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <button type="button" className="sell-icon" aria-label="Use a saved reply" title="Saved replies" onClick={() => setPick(true)}><MessageSquareText aria-hidden /></button>
          <label className="sell-icon" title="Add a photo"><ImagePlus aria-hidden /><span className="sr-only">Add a photo</span><input type="file" accept="image/*" className="sr-only" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <textarea ref={box} aria-label={`Message ${first}`} placeholder={`Message ${first}`} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button type="submit" className="send" aria-label="Send" disabled={!text.trim() && !photo}><SendHorizontal aria-hidden /></button>
        </form>
      </footer>
      <Sheet open={pick} onClose={() => setPick(false)} title="Saved replies" actions={<Btn kind="soft" to="/messages/replies">Edit saved replies</Btn>}>
        {replies.length ? <div className="-mx-5 sm:-mx-6">{replies.map((r) => <RowLink key={r.id} title={r.name} note={fill(r.text, c)} onClick={() => { setText(fill(r.text, c)); setPick(false); setTimeout(() => box.current?.focus(), 50); }} />)}</div> : <p className="k-soft">You haven’t saved any yet. Write the answers you type every week once, then use them in one tap.</p>}
      </Sheet>
    </section>
  );
}

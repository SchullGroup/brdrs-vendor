"use client";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Btn, Empty, Field, Page, TextArea } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { uid, useShow } from "../lib";
import { Ready, Sheet } from "../ui";
import { fill, removeReply, saveReply, setReplies, useReplies, type Reply } from "./store";

/** Answers the vendor types every week, written once. */
export function RepliesPage() {
  const show = useShow(), all = useReplies(), replies = show === "empty" ? [] : all;
  const [edit, setEdit] = useState<Reply | null>(show === "new" ? { id: "new", name: "", text: "" } : null), [tried, setTried] = useState(false);
  const add = () => { setTried(false); setEdit({ id: uid(), name: "", text: "" }); };
  const save = () => { if (!edit?.name.trim() || !edit.text.trim()) return setTried(true); saveReply(edit); setEdit(null); toast("Reply saved"); };
  const isNew = edit && !all.some((r) => r.id === edit.id);
  return (
    <Ready what="saved replies" area="BOOKINGS">
      <Page back={{ to: "/messages", label: "Messages" }} title="Saved replies" intro="Write an answer once and use it in any conversation. Your whole team can use them." actions={replies.length > 0 && <Btn onClick={add}><Plus aria-hidden className="size-5" />Write a reply</Btn>}>
        {replies.length ? <ul className="sell-replies">{replies.map((r) => (
          <li key={r.id}><div><h2>{r.name}</h2><p>{r.text.split(/(\{[^}]+\})/).map((t, i) => (t.startsWith("{") ? <mark key={i}>{t.slice(1, -1)}</mark> : t))}</p></div>
            <span><button type="button" className="sell-icon" aria-label={`Edit ${r.name}`} onClick={() => { setTried(false); setEdit(r); }}><Pencil aria-hidden /></button><button type="button" className="sell-icon" aria-label={`Delete ${r.name}`} onClick={() => { removeReply(r.id); toast(`${r.name} deleted`, { label: "Undo", run: () => setReplies(all) }); }}><Trash2 aria-hidden /></button></span></li>
        ))}</ul> : <Empty title="Nothing saved yet" actions={<Btn onClick={add}>Write a reply</Btn>}>Start with the question you answered twice this week.</Empty>}
        <Sheet open={!!edit} onClose={() => setEdit(null)} title={isNew ? "Write a reply" : "Edit reply"} actions={<><Btn onClick={save}>Save reply</Btn><Btn kind="soft" onClick={() => setEdit(null)}>Cancel</Btn></>}>
          {edit && <div className="k-form">
            <Field label="Name" hint="Only your team sees this." value={edit.name} error={tried && !edit.name.trim() ? "Give it a name." : undefined} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <TextArea label="Message" value={edit.text} error={tried && !edit.text.trim() ? "Write the message." : undefined} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
            <div className="k-bar"><span className="k-soft text-[15px]">Fill in for me:</span>{["first name", "booking"].map((t) => <button key={t} type="button" className="k-btn sm soft" onClick={() => setEdit({ ...edit, text: `${edit.text}{${t}}` })}>{t === "booking" ? "Booking number" : "First name"}</button>)}</div>
            {edit.text && <div><p className="k-legend mb-2">What a guest would read</p><p className="sell-bubble">{fill(edit.text, { guest: "Kwame Osei", ref: "HM-2094" })}</p></div>}
          </div>}
        </Sheet>
      </Page>
    </Ready>
  );
}

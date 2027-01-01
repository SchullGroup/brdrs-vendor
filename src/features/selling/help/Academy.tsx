"use client";
import { useState } from "react";
import { Btn, Field, Notice, Page, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { longDay, useShow } from "../lib";
import { PICS } from "../photos";
import { Group, Photo, Ready, Split } from "../ui";
import { EVENTS, LESSONS } from "./data";

/** Short lessons and, in the demo, live sessions and the partner newsletter. */
export function AcademyPage() {
  const show = useShow(), { user } = useMe(), [going, setGoing] = useState<string[]>([]), [email, setEmail] = useState(user.email), [joined, setJoined] = useState(show === "joined"), [bad, setBad] = useState(false), events = show === "no-events" ? [] : EVENTS;
  return (
    <Ready what="the academy">
      <Page title="Partner academy" intro="Short lessons on the things partners ask about most.">
        <ol className="sell-lessons">{LESSONS.map((l, i) => <li key={l.id}><KitLink to={`/help/article?id=${l.id}`}><Photo src={[PICS.whiteLiving, PICS.carnivalRoad, PICS.supper, PICS.traveller][i]} /><b>{l.title}</b><span>{l.line}</span></KitLink></li>)}</ol>
        {/* BRDRS has no sessions to join or partner newsletter yet, so only the demo shows them. */}
        {!LIVE && <Split aside={
          <Group title="Partner newsletter" note="New ideas, dates to know and what other partners are trying. You can stop at any time.">
            {joined ? <Notice tone="good" title="You’re on the list" actions={<Btn small kind="white" onClick={() => { setJoined(false); toast("You won’t get the newsletter"); }}>Unsubscribe</Btn>}>The next one goes to {email}.</Notice> : (
              <form className="k-form" noValidate onSubmit={(e) => { e.preventDefault(); if (!/@.+\./.test(email)) return setBad(true); setBad(false); setJoined(true); }}><Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={bad ? "Add a full email address." : undefined} /><div className="k-acts"><Btn type="submit">Sign up</Btn></div></form>
            )}
          </Group>
        }>
          <Group title="Live online sessions">
            {events.length ? <ul className="sell-docs">{events.map((e) => { const on = going.includes(e.id); return <li key={e.id} className="sell-doc"><div><b>{e.title}</b><small>{longDay(e.on)} at {e.at}, Lagos time. {e.host}</small></div>{on && <Status tone="good">You’re going</Status>}<Btn small kind={on ? "soft" : "white"} disabled={e.full} onClick={() => { setGoing(on ? going.filter((x) => x !== e.id) : [...going, e.id]); toast(on ? "Place given up" : "Place saved. We’ll email you the link."); }}>{e.full ? "Full" : on ? "Cancel" : "Save my place"}</Btn></li>; })}</ul> : <p className="k-soft">Nothing planned right now. Sign up to the newsletter and we’ll tell you when there is.</p>}
          </Group>
        </Split>}
      </Page>
    </Ready>
  );
}

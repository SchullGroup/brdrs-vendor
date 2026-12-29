"use client";
import { useState } from "react";
import { Btn, Field, Notice, Page, PickOne, Pills, Status } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { codeOf, fromPrice, kindName } from "../listings/model";
import { titleOf, useListings } from "../listings/store";
import { joined, money, useShow } from "../lib";
import { PICS } from "../photos";
import { Confirm, Group, Photo, Ready, Split, Stepper } from "../ui";
import { setRewards, useGrow } from "./store";

const EXTRAS = ["Late checkout", "Welcome drink", "Free airport pickup", "Room upgrade when free"];
/* TODO(copy): how BRDRS Rewards works, who pays for the offer and how members are told. */
export function RewardsPage() {
  const show = useShow(), vendor = useMe().vendor.id, r = useGrow((s) => s.rewards), listings = useListings().filter((l) => l.status === "live"), [setup, setSetup] = useState(show === "setup"), [draft, setDraft] = useState(r), [leave, setLeave] = useState(false);
  const on = r.on || show === "on", l = listings.find((x) => draft.listings.includes(x.id)), price = (l && fromPrice(l)) || 0;
  const offer = (d: typeof r) => (d.kind === "money" ? `${d.off}% off for members` : d.extra || "Your extra"), ready = draft.listings.length > 0 && (draft.kind === "money" || !!draft.extra.trim());
  if (setup) return (
    <Ready what="rewards" area="LISTING" level="EDIT">
      <Page back={{ to: "/grow", label: "Ideas" }} title="Your member offer" intro="Only signed-in BRDRS Rewards members see it.">
        <Split aside={<section className="sell-price" aria-label="What members will see"><p className="k-soft">What members will see</p><h2>{l ? titleOf(l) : "Pick a listing"}</h2>{draft.kind === "money" ? <><p className="was"><s>{money(price, l ? codeOf(l) : "NGN")}</s></p><p className="now">{money(price * (1 - draft.off / 100), l ? codeOf(l) : "NGN")}</p></> : <p className="now">{draft.extra || "Your extra"}</p>}<p>{draft.kind === "money" ? "Member price" : "Free for members"}</p></section>}>
          <PickOne cols label="What members get" value={draft.kind} onPick={(kind) => setDraft({ ...draft, kind })} items={[{ id: "money", title: "Money off", note: "A lower price" }, { id: "extra", title: "Something extra", note: "Your price stays the same" }]} />
          {draft.kind === "money" ? <div className="sell-season"><Stepper label="Take off" value={draft.off} min={5} max={40} onChange={(off) => setDraft({ ...draft, off })} say={(n) => `${n}%`} /></div> : <div className="k-form"><Pills label="Ideas" value={draft.extra} onPick={(extra) => setDraft({ ...draft, extra })} items={EXTRAS.map((e) => ({ id: e, name: e }))} /><Field label="Or write your own" value={draft.extra} onChange={(e) => setDraft({ ...draft, extra: e.target.value })} /></div>}
          <Group title="Where it applies"><Pills label="Listings" value={draft.listings} onPick={(id) => setDraft({ ...draft, listings: draft.listings.includes(id) ? draft.listings.filter((x) => x !== id) : [...draft.listings, id] })} items={listings.map((x) => ({ id: x.id, name: titleOf(x) }))} /></Group>
          <div className="k-acts"><Btn disabled={!ready} onClick={() => { setRewards(vendor, { ...draft, on: true }); setSetup(false); toast(on ? "Offer saved" : "You’re in BRDRS Rewards"); }}>{on ? "Save offer" : "Join rewards"}</Btn><Btn kind="soft" onClick={() => setSetup(false)}>Cancel</Btn></div>
        </Split>
      </Page>
    </Ready>
  );
  return (
    <Ready what="rewards" area="LISTING" level="EDIT">
      <Page title="BRDRS Rewards" intro="Travellers who book often join BRDRS Rewards. Give them something and they’ll see you marked for members." actions={on && <Status tone="good">You’re in</Status>}>
        {on ? <>
          <div className="sell-hero"><Photo src={PICS.hammock} /><div><h2>{offer(r)}</h2><p>On {joined(listings.filter((x) => r.listings.includes(x.id)).map((x) => `${titleOf(x)} (${kindName(x).toLowerCase()})`))}. Members see it when they search and on your page.</p><div className="k-acts"><Btn onClick={() => { setDraft(r); setSetup(true); }}>Change offer</Btn><Btn kind="soft" onClick={() => setLeave(true)}>Leave rewards</Btn></div></div></div>
          <Notice title="Your first member bookings will show here">We’ll count how many members booked and what they spent.</Notice>
        </> : <>
          <div className="sell-hero"><Photo src={PICS.hammock} /><div><h2>Be the place regulars come back to</h2><p>You pick the offer, which listings it covers and when it stops. A late checkout can work as well as money off.</p><div className="k-acts"><Btn onClick={() => { setDraft(r.listings.length ? r : { ...r, listings: listings.slice(0, 1).map((x) => x.id) }); setSetup(true); }}>Set up an offer</Btn></div></div></div>
          <Group title="Before you join"><ul className="sell-tips"><li>You pay for the offer. BRDRS doesn’t top it up.</li><li>It doesn’t add to your promotions. Members get whichever is better.</li><li>You can leave when you like. Bookings already made keep the offer.</li></ul></Group>
        </>}
        <Confirm open={leave} onClose={() => setLeave(false)} title="Leave BRDRS Rewards?" action="Leave rewards" danger onConfirm={() => { setRewards(vendor, { on: false }); setLeave(false); toast("You’ve left BRDRS Rewards", { label: "Undo", run: () => setRewards(vendor, { on: true }) }); }}>Members will see your usual prices. Bookings already made keep the offer.</Confirm>
      </Page>
    </Ready>
  );
}

"use client";
import { useState } from "react";
import { Btn, Notice } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { Group, Split } from "../ui";
import { ListingFrame, WithListing } from "./Frame";
import { KINDS, policyOf, type Listing, type PolicyId } from "./model";
import { saveListing } from "./store";
import { PolicyPicker } from "./steps/shared";

export const PolicyPage = () => <WithListing>{(l) => <Policy key={l.id} l={l} />}</WithListing>;

function Policy({ l }: { l: Listing }) {
  const [pick, setPick] = useState<PolicyId | "">(l.policy), changed = pick !== l.policy, name = policyOf(pick)?.name, guests = KINDS[l.kind].guest[1];
  return (
    <ListingFrame l={l} page="policy">
      <Split aside={
        <>
          <Group title={`What ${guests} read`}><blockquote className="sell-quote">{pick === "none" ? "No refunds. You can pass your booking to someone else." : policyOf(pick)?.line}</blockquote><p className="k-soft mt-4 leading-relaxed">It’s on the listing, at checkout and in the confirmation, so nobody is surprised.</p></Group>
          {/* TODO(copy): BRDRS to confirm when a vendor's own policy is overruled. */}
          <Notice title="When BRDRS steps in">If you cancel, or the booking isn’t what you described, the guest gets their money back whatever policy you pick.</Notice>
        </>
      }>
        <Group title="If someone cancels" note="These are the BRDRS standard policies. A softer one usually wins more bookings, a firmer one protects your busiest dates."><PolicyPicker value={pick} onPick={setPick} /></Group>
        <div className="k-acts"><Btn disabled={!changed} onClick={() => { saveListing(l.id, { policy: pick }); toast(`Saved. New bookings get the ${name} policy.`); }}>Save policy</Btn>{changed && <Btn kind="soft" onClick={() => setPick(l.policy)}>Keep {policyOf(l.policy)?.name}</Btn>}<span className="k-soft">{changed ? "Bookings you already have keep the policy they were made with." : `${policyOf(l.policy)?.name ?? "Nothing"} is in use now.`}</span></div>
      </Split>
    </ListingFrame>
  );
}

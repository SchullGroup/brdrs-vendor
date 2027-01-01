"use client";
import { useSearchParams } from "next/navigation";
import { Btn, Timeline } from "@/kit/kit";
import { Mascot } from "@/kit/Mascot";
import { useApplication } from "@/lib/api/joining";
import { LIVE } from "@/lib/live";
import { usePass } from "./application";
import { findBusiness, SAMPLES, useBusinesses } from "./businesses";
import { countryOf } from "./data";
import { JoinTop } from "./parts";

/** Right after sending, signed out. The same news waits at /join, or for the demo in the portal at /status. */
export const Sent = LIVE ? RealSent : PracticeSent;
function PracticeSent() {
  const list = useBusinesses(), b = findBusiness(list, useSearchParams().get("business")) ?? SAMPLES[3];
  return <Thanks name={b.name} country={b.country} portal={`/status?business=${b.id}`} />;
}
function RealSent() {
  const { answers } = useApplication(usePass()).data ?? {};
  return <Thanks name={answers?.name || "your business"} country={answers?.country ?? ""} />;
}

function Thanks({ name, country, portal }: { name: string; country: string; portal?: string }) {
  return (
    <>
      <JoinTop />
      <main className="j-moment">
        <Mascot mood="happy" size={230} world={countryOf(country).mash ? "mash" : "detty"} />
        <h1 tabIndex={-1}>That&apos;s your part done</h1>
        <p>Your application for {name} has been submitted. We&apos;ll follow up with next steps by email{portal ? ", and they'll be in your portal too" : ""}.</p>
        <div className="k-acts">{portal ? <><Btn to={portal}>Open my portal</Btn><Btn kind="soft" to="/businesses/new">Add another business</Btn></> : <><Btn to="/join">See where it is</Btn><Btn kind="soft" to="/join?show=new">Add another business</Btn></>}</div>
        {/* TODO(copy): add the expected review time once BRDRS confirms it. */}
        <div className="mt-10 w-full max-w-md text-left"><Timeline items={[{ state: "done", title: "You sent your application" }, { state: "now", title: "Someone at BRDRS reads it", note: "They check your details and documents. If something's missing, they'll say exactly what." }, portal ? { title: "You go live", note: "Until then, you can write your listing and add photos." } : { title: "You get your sign-in", note: "Then you write your listing, add photos and open your dates." }]} /></div>
      </main>
    </>
  );
}

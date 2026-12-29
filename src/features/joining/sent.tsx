"use client";
import { useSearchParams } from "next/navigation";
import { Btn, Timeline } from "@/kit/kit";
import { Mascot } from "@/kit/Mascot";
import { findBusiness, SAMPLES, useBusinesses } from "./businesses";
import { countryOf } from "./data";
import { JoinTop } from "./parts";

/** Right after sending. Works signed out; the same news waits in the portal at /status. */
export function Sent() {
  const list = useBusinesses(), b = findBusiness(list, useSearchParams().get("business")) ?? SAMPLES[3];
  return (
    <>
      <JoinTop />
      <main className="j-moment">
        <Mascot mood="happy" size={230} world={countryOf(b.country).mash ? "mash" : "detty"} />
        <h1 tabIndex={-1}>That&apos;s your part done</h1>
        <p>Your application for {b.name} has been submitted. We&apos;ll follow up with next steps by email, and they&apos;ll be in your portal too.</p>
        <div className="k-acts"><Btn to={`/status?business=${b.id}`}>Open my portal</Btn><Btn kind="soft" to="/businesses/new">Add another business</Btn></div>
        {/* TODO(copy): add the expected review time once BRDRS confirms it. */}
        <div className="mt-10 w-full max-w-md text-left"><Timeline items={[{ state: "done", title: "You sent your application" }, { state: "now", title: "Someone at BRDRS reads it", note: "They check your details and documents. If something's missing, they'll say exactly what." }, { title: "You go live", note: "Until then, you can write your listing and add photos." }]} /></div>
      </main>
    </>
  );
}

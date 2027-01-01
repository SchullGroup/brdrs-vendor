"use client";
/* What the new owner sees from the email: a business they've been offered. Outside the portal, because they may not have an account yet. */
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Btn, Confirm, Empty, Field, FormAlert, Lines, Loading, Outcome } from "@/kit/kit";
import { acceptOffer, declineOffer, useOffer, type Offer } from "@/lib/api/businesses";
import { ApiError } from "@/lib/api/client";
import { useSaving } from "@/lib/saving";
import { COUNTRIES, photoOf, typeOf } from "./data";
import { JoinTop, Photo, useFreshPage } from "./parts";

export function OfferPage() {
  const token = useSearchParams().get("token") ?? "", query = useOffer(token), [answer, setAnswer] = useState<{ yes: boolean; email: string; name: string } | null>(null);
  const gone = !token || (query.error instanceof ApiError && [400, 404].includes(query.error.status));
  useFreshPage(answer ? "answered" : "offer");
  return (
    <>
      <JoinTop><Btn kind="soft" small to="/login">Sign in</Btn></JoinTop>
      <main className="j-wrap grid flex-1 content-start gap-9 py-8">
        {answer ? (answer.yes
          ? <Outcome mood="happy" title={`${answer.name} is yours`} actions={<Btn to="/login">Sign in</Btn>}>Sign in with {answer.email} and pick it from your list of businesses. Before the next payout, add the account you want the money to go to.</Outcome>
          : <Outcome mood="asleep" title="You've said no" actions={<Btn kind="soft" to="/join">About BRDRS</Btn>}>We&apos;ve told the owner. {answer.name} stays with them.</Outcome>)
          : gone ? <Outcome mood="lost" title="This link has ended" actions={<Btn kind="soft" to="/login">Go to sign in</Btn>}>It works for two weeks, and stops once it&apos;s answered, cancelled or sent again. Look for a newer email, or ask the owner to send another.</Outcome>
          : query.isError ? <Empty mood="oops" title="We couldn’t open this" actions={<Btn onClick={() => void query.refetch()}>Try again</Btn>}>Check your connection and try again.</Empty>
          : !query.data ? <Loading>Opening your offer…</Loading>
          : <Offered token={token} offer={query.data} onAnswer={(yes) => setAnswer({ yes, email: query.data.email, name: query.data.business.name })} />}
      </main>
    </>
  );
}

function Offered({ token, offer, onAnswer }: { token: string; offer: Offer; onAnswer: (yes: boolean) => void }) {
  const { business: b } = offer, [first = "", ...rest] = offer.name.split(" "), type = typeOf(b.type.toLowerCase()), country = COUNTRIES.find((c) => c.name === b.country || c.code === b.country);
  const [d, setD] = useState({ firstName: first, lastName: rest.join(" "), password: "" }), [tried, setTried] = useState(false), [sure, setSure] = useState(false), { busy, error, run } = useSaving();
  const bad = offer.hasAccount ? {} : { firstName: d.firstName.trim() ? undefined : "Add your first name.", lastName: d.lastName.trim() ? undefined : "Add your last name.", password: d.password.length > 7 ? undefined : "Use at least 8 characters." };
  const text = (k: keyof typeof d) => ({ value: d[k], error: tried ? bad[k] : undefined, onChange: (e: { target: { value: string } }) => setD((v) => ({ ...v, [k]: e.target.value })) });
  const accept = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!Object.values(bad).some(Boolean) && (await run(() => acceptOffer({ token, ...(offer.hasAccount ? {} : { ...d, firstName: d.firstName.trim(), lastName: d.lastName.trim() }) })))) onAnswer(true);
  };
  return (
    <>
      <div className="j-cover min-h-[clamp(320px,42vw,480px)]!"><Photo src={b.img ?? photoOf(type.id, country?.code ?? "")} sizes="100vw" eager /><h1 tabIndex={-1}>{b.name} could be yours</h1><p>{offer.from} wants to hand it to you, {first}.</p></div>
      <div className="grid gap-x-16 gap-y-9 lg:grid-cols-2">
        <Lines rows={[{ label: "What it is", value: type.name }, { label: "Where", value: [b.city, b.country].filter(Boolean).join(", ") || "Not given" }, { label: "Bookings to come", value: String(offer.bookingsToCome) }, { label: "Reviews", value: String(offer.reviews) }]} />
        <form className="k-form content-start" onSubmit={accept} noValidate>
          <p className="j-lead">Say yes and you take on its page, its reviews and the bookings already made. BRDRS will ask for your payout details and any documents in your name.</p>
          {offer.hasAccount ? <p className="k-soft">It will be added to the BRDRS account for {offer.email}.</p> : <>
            <h2 className="k-h2 mt-3">Your sign-in</h2>
            <p className="k-soft">You&apos;ll use {offer.email} and a password you choose now.</p>
            <div className="k-two"><Field label="First name" autoComplete="given-name" {...text("firstName")} /><Field label="Last name" autoComplete="family-name" {...text("lastName")} /></div>
            <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" {...text("password")} />
          </>}
          {!sure && <FormAlert message={error} />}
          <div className="k-acts"><Btn type="submit" busy={busy && !sure}>Accept {b.name}</Btn><Btn kind="soft" disabled={busy} onClick={() => setSure(true)}>No, thank you</Btn></div>
        </form>
      </div>
      <Confirm open={sure} onClose={() => setSure(false)} title={`Say no to ${b.name}?`} action="Say no" busy={busy} onConfirm={async () => { if (await run(() => declineOffer(token))) onAnswer(false); }}>{offer.from} keeps it. They&apos;d have to ask you again if you change your mind.<FormAlert message={error} /></Confirm>
    </>
  );
}

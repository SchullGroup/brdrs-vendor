"use client";
import { useState } from "react";
import { Landmark, Smartphone } from "lucide-react";
import { Btn, Field, Lines, Loading, Notice, PickOne, Status } from "@/kit/kit";
import { countryOf, moneyName } from "./data";
import type { Draft, PartnerState, Problems } from "./draft";

export type PayDraft = Pick<Draft, "country" | "method" | "bank" | "holder" | "last4">;

/** Where BRDRS sends the money. The full number stays in this component and goes to `onNumber`: only its last four digits are kept. */
export function DirectPayout({ pay, bad, onChange, onNumber }: { pay: PayDraft; bad: Problems; onChange: (p: Partial<PayDraft>) => void; onNumber?: (digits: string) => void }) {
  const c = countryOf(pay.country), bank = pay.method === "bank";
  const [number, setNumber] = useState<string | null>(pay.last4 ? null : "");
  const enough = c.code === "NG" && bank ? 10 : 6;
  const type = (v: string) => { const digits = v.replace(/\D/g, "").slice(0, 18); setNumber(digits); onNumber?.(digits); onChange({ last4: digits.length >= enough && (enough !== 10 || digits.length === 10) ? digits.slice(-4) : "" }); };
  // A new bank or name goes with the whole number, and we don't have it any more.
  const edit = (p: Partial<PayDraft>) => { const again = onNumber && number === null; if (again) setNumber(""); onChange(again ? { ...p, last4: "" } : p); };
  return (
    <div className="k-form">
      {c.mobile && <PickOne label="How you'd like to be paid" cols value={pay.method} onPick={(method) => { type(""); onChange({ method, bank: "", last4: "" }); }} items={[{ id: "bank", title: "Bank account", icon: <Landmark aria-hidden /> }, { id: "mobile", title: "Mobile money", icon: <Smartphone aria-hidden /> }]} />}
      <Field label={bank ? "Bank" : "Mobile money provider"} autoComplete="off" value={pay.bank} onChange={(e) => edit({ bank: e.target.value })} error={bad.bank} />
      {number === null
        ? <div className="k-field"><span className="k-legend">{bank ? "Account number" : "Mobile money number"}</span><div className="flex min-h-[50px] items-center justify-between gap-4 rounded-[14px] bg-(--raise) px-4"><span className="tabular-nums">Ending {pay.last4}</span><button type="button" className="k-link cursor-pointer" onClick={() => type("")}>Change</button></div></div>
        : <Field label={bank ? "Account number" : "Mobile money number"} inputMode="numeric" autoComplete="off" value={number} onChange={(e) => type(e.target.value)} error={bad.last4} hint={enough === 10 ? "The 10-digit number" : undefined} />}
      <Field label="Name on the account" autoComplete="off" value={pay.holder} onChange={(e) => edit({ holder: e.target.value })} error={bad.holder} hint="It should match your business, or the name on your ID." />
    </div>
  );
}

/** Stands in for the payment partner's own embedded form. It asks for nothing and saves nothing.
    TODO(config): swap for the partner's real component, and use its name once BRDRS confirms it. */
export function PartnerForm({ state, country, onState }: { state: PartnerState; country: string; onState: (s: PartnerState) => void }) {
  const [busy, setBusy] = useState(false);
  const go = (next: PartnerState) => { setBusy(true); setTimeout(() => { setBusy(false); onState(next); }, 1100); };
  const code = moneyName(countryOf(country).money);
  return (
    <section className="j-partner" aria-label="Payment partner's form, practice version">
      <header><h2>Our payment partner</h2><Status>Practice version</Status></header>
      {busy ? <Loading>Checking with the payment partner</Loading>
        : state === "done" ? <><Notice tone="good" title="Payouts are set up">Your money goes to the account you gave our payment partner.</Notice><Lines rows={[{ label: "ID", value: "Sample ID, accepted" }, { label: "Account", value: "Sample account ending 0000" }, { label: "Paid in", value: code }]} /><Btn kind="soft" onClick={() => onState("none")}>Change these details</Btn></>
        : state === "more" ? <><Notice tone="warn" title="The payment partner needs one more thing">They couldn&apos;t confirm your address from your ID. A bank statement or utility bill from the last three months will do it.</Notice><Btn onClick={() => go("done")}>Send a sample bill</Btn></>
        : state === "bank" ? <><p className="k-soft leading-relaxed">In the real form you&apos;d add the account you want {code} paid into. This one asks for nothing.</p><Btn onClick={() => go("done")}>Use a sample account</Btn></>
        : <><p className="k-soft leading-relaxed">In the real form you&apos;d show your ID and add your bank details here, straight to our payment partner. This one asks for nothing.</p><Btn onClick={() => go("bank")}>Use a sample ID</Btn></>}
    </section>
  );
}

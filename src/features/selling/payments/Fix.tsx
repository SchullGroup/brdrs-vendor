"use client";
import { useState } from "react";
import { Btn, Field, Lines, Notice, Page, PickOne, Select, Status, Timeline } from "@/kit/kit";
import { longDay, money, useShow } from "../lib";
import { Group, Ready, Split } from "../ui";
import { EARNINGS, markFixed, sum } from "./data";

/** A payout came back. Fix the account and send it again. Money trouble, so no mascot. */
export function FixPayoutPage() {
  const show = useShow(), amount = sum(EARNINGS.filter((e) => e.payout === "PO-1032"));
  const [way, setWay] = useState<"fix" | "bank" | "mobile">("fix"), [name, setName] = useState("Marbela Group Ltd"), [bank, setBank] = useState(""), [number, setNumber] = useState(""), [tried, setTried] = useState(false);
  const [state, setState] = useState<"form" | "checking" | "wrong" | "done">(show === "mismatch" ? "wrong" : show === "done" ? "done" : "form");
  const need = { name: !name.trim() ? "Add the name on the account." : "", bank: way !== "fix" && !bank ? "Choose one." : "", number: way !== "fix" && number.replace(/\D/g, "").length < 8 ? "Check the number. It looks too short." : "" };
  const save = () => {
    if (need.name || need.bank || need.number) return setTried(true);
    setState("checking");
    // TODO(backend): POST the payout account, then the bank checks the name. Here the old spelling fails, so both endings can be seen.
    setTimeout(() => { if (way === "fix" && name.trim() === "Marbela Group Ltd") setState("wrong"); else { markFixed(); setState("done"); } }, 1100);
  };
  if (state === "done") return (
    <Ready what="payouts" area="PAYMENTS" level="EDIT"><Page narrow title="Your details are fixed" intro={`We’ll send ${money(amount)} again with your next payout.`} actions={<Status tone="good">Account confirmed</Status>}>
      <Timeline items={[{ title: "PO-1032 came back", note: longDay("2026-12-24"), state: "done" }, { title: "You fixed the account", note: "Your bank confirmed the name.", state: "done" }, { title: "Goes out again in PO-1033", note: longDay("2026-12-31"), state: "now" }, { title: "In your account", note: "Your bank decides how long this takes." }]} />
      <div className="k-acts"><Btn to="/payments/earnings">Back to earnings</Btn><Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn></div>
    </Page></Ready>
  );
  return (
    <Ready what="payouts" area="PAYMENTS" level="EDIT">
      <Page back={{ to: "/payments/earnings", label: "Earnings" }} title="Fix your payout" intro="Your bank sent this payout back because the account name doesn’t match. The money is safe with us.">
        <Split aside={
          <Group title="Payout PO-1032"><Lines rows={[{ label: "Sent", value: longDay("2026-12-24") }, { label: "Came back", value: longDay("2026-12-26") }, { label: "To", value: "Sample Bank, ending 0000" }, { label: "Bank’s reason", value: "Name doesn’t match" }]} total={{ label: "Waiting to be sent", value: money(amount) }} /></Group>
        }>
          <>
            {state === "wrong" && <Notice tone="bad" alert title="That name still doesn’t match">Copy it exactly from your bank app or a statement, including “Ltd” and any middle names.</Notice>}
            <PickOne label="How to fix it" value={way} onPick={(w) => { setWay(w); setTried(false); setState("form"); }} items={[{ id: "fix", title: "Correct the name", note: "Same account, spelled the way your bank has it" }, { id: "bank", title: "Use a different bank account" }, { id: "mobile", title: "Use mobile money" }]} />
            <div className="k-form">
              <Field label={way === "mobile" ? "Name on the wallet" : "Name on the account"} value={name} hint="Exactly as your bank has it." error={tried ? need.name : undefined} onChange={(e) => setName(e.target.value)} />
              {way !== "fix" && <div className="k-two items-start">
                <Select label={way === "bank" ? "Bank" : "Network"} value={bank} error={tried ? need.bank : undefined} onChange={(e) => setBank(e.target.value)}><option value="">Choose…</option>{(way === "bank" ? ["Sample Bank", "Example Trust Bank", "Placeholder Bank"] : ["Sample Mobile", "Example Pay"]).map((b) => <option key={b}>{b}</option>)}</Select>
                <Field label={way === "bank" ? "Account number" : "Phone number"} inputMode="numeric" autoComplete="off" value={number} error={tried ? need.number : undefined} onChange={(e) => setNumber(e.target.value)} />
              </div>}
            </div>
            <div className="k-acts"><Btn busy={state === "checking"} onClick={save}>{state === "checking" ? "Checking with your bank" : "Check and save"}</Btn><Btn kind="soft" to="/help/contact?topic=payout">Ask us for help</Btn></div>
          </>
        </Split>
      </Page>
    </Ready>
  );
}

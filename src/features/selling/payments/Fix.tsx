"use client";
import { useState } from "react";
import { bankOf, Failed, Loaded } from "@/components/parts";
import { Btn, Empty, Field, Lines, Notice, Page, PickOne, Select, Status, Timeline } from "@/kit/kit";
import { cameBack, nextPayoutDate, useAccountName, useBanks, usePayout, usePayouts, usePayoutSettings, useSavePayoutAccount, type PayoutDetail, type PayoutSettings } from "@/lib/api/payments";
import { useMe } from "@/lib/api/me";
import { formatMoney } from "@/lib/format";
import { walletProviders } from "@/store/vendor-store";
import { addDays, longDay, useShow } from "../lib";
import { Group, Ready, Split } from "../ui";

const back = { to: "/payments/earnings", label: "Earnings" };
/** A payout came back. Fix the account and send it again. Money trouble, so no mascot. */
export function FixPayoutPage() {
  const list = usePayouts(1, 20), settings = usePayoutSettings(), failed = cameBack(list.data);
  // The payout stops being "failed" as soon as it's fixed, so remember which one this page is about.
  const [id, setId] = useState<string>();
  if (failed && failed.id !== id) setId(failed.id);
  const show = useShow(), detail = usePayout(id ?? (show === "done" ? list.data?.payouts.find((p) => p.status === "FAILED")?.id : undefined));
  return (
    <Ready what="payouts" area="PAYMENTS" level="EDIT">
      <Loaded query={list} what="your payouts">{() => !id && !detail.data ? (
        <Page back={back} title="Fix your payout"><Empty mood="happy" title="Nothing to fix" actions={<Btn to="/payments/payouts">See your payouts</Btn>}>Every payout has gone through. If your bank sends one back, you can sort it out here.</Empty></Page>
      ) : <Loaded query={settings} what="your payout account">{(s) => <Loaded query={detail} what="this payout">{(p) => <Fix p={p} settings={s} />}</Loaded>}</Loaded>}</Loaded>
    </Ready>
  );
}

type Way = "same" | "bank" | "mobile";
function Fix({ p, settings }: { p: PayoutDetail; settings: PayoutSettings }) {
  const show = useShow(), { today } = useMe(), amount = formatMoney(p.netAmount, p.currency), save = useSavePayoutAccount(), banks = useBanks();
  const now = settings.accounts.find((a) => a.currency === p.currency), naira = p.currency === "NGN";
  const [way, setWay] = useState<Way>("same"), [bank, setBank] = useState(""), [holder, setHolder] = useState(""), [number, setNumber] = useState(""), [tried, setTried] = useState(false), [done, setDone] = useState(show === "done");
  const code = way === "same" ? (now?.bankCode ?? "") : bank, digits = number.replace(/\D/g, ""), found = useAccountName(naira && way !== "mobile" ? code : "", digits);
  // Read once: after saving, the schedule may already show the payout after this one.
  const [goes] = useState(() => nextPayoutDate(addDays(today, 1), settings.schedule.schedule, settings.schedule.payoutDay)), sent = p.transferProgress.scheduledFor;
  const names = naira && way !== "mobile";
  const need = {
    bank: way !== "same" && !bank ? "Choose one." : "",
    number: names ? (digits.length !== 10 ? "Enter all 10 digits." : found.isError ? "Your bank can’t find that number. Check it and try again." : "") : digits.length < 8 ? "Check the number. It looks too short." : "",
    holder: !names && holder.trim().length < 2 ? "Add the name on the account." : "",
  };
  const submit = () => {
    if (need.bank || need.number || need.holder) return setTried(true);
    if (names && !found.data) return;
    save.mutate({ currency: p.currency, input: way === "mobile" ? { method: "MOBILE_MONEY", mobileProvider: bank, walletPhone: digits, accountHolder: holder.trim() } : { method: "BANK", bankName: way === "same" ? (now?.bankName ?? "") : (banks.data?.find((b) => b.code === bank)?.name ?? bank), bankCode: code || undefined, accountHolder: found.data?.accountName ?? holder.trim(), accountNumber: digits } }, { onSuccess: () => { setDone(true); scrollTo({ top: 0 }); } });
  };
  if (done) return (
    <Page narrow title="Your details are fixed" intro={`We’ll send ${amount} again with your next payout.`} actions={<Status tone="good">Account saved</Status>}>
      <Timeline items={[{ title: `${p.reference} came back`, note: sent ? `Sent ${longDay(sent)}` : undefined, state: "done" }, { title: "You fixed the account", note: now ? `${now.bankName ?? now.mobileProvider}, ending ${(now.accountNumberMasked ?? now.walletPhone ?? "").slice(-4)}` : undefined, state: "done" }, { title: "Goes out again", note: longDay(goes), state: "now" }, { title: "In your account", note: "Your bank decides how long this takes." }]} />
      <div className="k-acts"><Btn to="/payments/payouts">See your payouts</Btn><Btn kind="soft" to="/payments/payout-settings">Payout settings</Btn></div>
    </Page>
  );
  return (
    <Page back={back} title="Fix your payout" intro="Your bank sent this payout back because the account name doesn’t match. The money is safe with us.">
      <Split aside={<Group title={`Payout ${p.reference}`}><Lines rows={[...(sent ? [{ label: "Sent", value: longDay(sent) }] : []), ...(p.destination ? [{ label: "To", value: bankOf(p.destination) }] : []), ...(now ? [{ label: "Name we used", value: now.accountHolder }] : []), { label: "Bank’s reason", value: "Name doesn’t match" }]} total={{ label: "Waiting to be sent", value: amount }} /></Group>}>
        <PickOne label="How to fix it" value={way} onPick={(w) => { setWay(w); setTried(false); setBank(""); setNumber(""); save.reset(); }} items={[{ id: "same", title: "Keep this account, correct the name", note: naira ? "Type the number again and we’ll read the name from your bank" : "Same account, spelled the way your bank has it" }, { id: "bank", title: "Use a different bank account" }, ...(naira ? [{ id: "mobile" as const, title: "Use mobile money" }] : [])]} />
        <div className="k-form">
          {way !== "same" && <Select label={way === "bank" ? "Bank" : "Network"} value={bank} error={tried ? need.bank || undefined : undefined} onChange={(e) => setBank(e.target.value)}><option value="">Choose…</option>{way === "mobile" ? walletProviders.map((w) => <option key={w}>{w}</option>) : (banks.data ?? []).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</Select>}
          <Field label={way === "mobile" ? "Phone number" : "Account number"} inputMode="numeric" autoComplete="off" value={number} hint={way === "same" && now ? `The one ending ${(now.accountNumberMasked ?? "").slice(-4)}.` : undefined} error={tried ? need.number || undefined : undefined} onChange={(e) => setNumber(e.target.value)} />
          {names ? <div role="status">{digits.length === 10 && code && (found.isFetching ? <p className="k-soft">Asking your bank for the name…</p> : found.data && <Notice tone="good" title={found.data.accountName}>That’s the name your bank has for this number. We’ll use it from now on.</Notice>)}</div>
            : <Field label={way === "mobile" ? "Name on the wallet" : "Name on the account"} value={holder} hint="Exactly as your bank has it, including “Ltd” and any middle names." error={tried ? need.holder || undefined : undefined} onChange={(e) => setHolder(e.target.value)} />}
          <Failed error={save.error} fallback="We couldn’t save the account. Try again." />
        </div>
        <div className="k-acts"><Btn busy={save.isPending} onClick={submit}>Save and send it again</Btn><Btn kind="soft" to="/help/contact?topic=payout">Ask us for help</Btn></div>
      </Split>
    </Page>
  );
}

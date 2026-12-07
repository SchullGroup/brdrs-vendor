"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import {
  nextPayoutDate,
  useAccountName,
  useBanks,
  usePayoutSettings,
  useSavePayoutAccount,
  useSaveSchedule,
  useUnlinkPayoutAccount,
  type Currency,
  type PayoutAccount,
  type PayoutSchedule,
  type PayoutSettings as Settings,
  type ScheduleInput,
} from "@/lib/api/payments";
import { formatFullDate } from "@/lib/format";
import { banks, walletProviders } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-6";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";
const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted";
const segmentClass = (active: boolean) =>
  `rounded-md border px-4 py-2 text-[15px] ${
    active ? "border-brand bg-brand-soft font-medium text-brand" : "border-line hover:bg-subtle"
  }`;

const scheduleLabel: Record<PayoutSchedule, string> = { DAILY: "Daily", WEEKLY: "Weekly", MONTHLY: "Monthly" };
const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]; // payoutDay 1–7
const monthDays = Array.from({ length: 28 }, (_, i) => i + 1); // every month has them
const currencyName: Record<Currency, string> = {
  NGN: "Nigerian naira",
  USD: "US dollar",
  GBP: "British pound",
  EUR: "Euro",
};

// "••••8821" → "8821"
const last4 = (text: string | null) => (text ?? "").slice(-4);
// "+2348123456789" → "+234 812 345 6789"
const formatPhone = (phone: string) => phone.replace(/^\+234(\d{3})(\d{3})(\d{4})$/, "+234 $1 $2 $3");
// The saved option stays in the list even when it isn't one of ours.
const withSaved = (options: string[], saved: string | null | undefined) =>
  saved && !options.includes(saved) ? [saved, ...options] : options;

// Moves focus to the first field with an error, once the errors have rendered.
function focusFirstError(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

// Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
function useSavedFlag() {
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => () => setSaved(false), []);
  return [saved, setSaved] as const;
}

export function PayoutSettings() {
  const settings = usePayoutSettings();
  const saveSchedule = useSaveSchedule();
  // Bumped on Save, so the schedule form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useSavedFlag();
  const [kind, setKind] = useState<PayoutAccount["method"]>("BANK");
  const [bankCurrency, setBankCurrency] = useState<Currency>("NGN");

  function editBankAccount(currency: Currency) {
    flushSync(() => {
      setKind("BANK");
      setBankCurrency(currency);
    });
    document.getElementById("bank")?.focus();
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Payout Settings</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-success">
            {saved && "Settings saved"}
          </p>
          <button
            type="submit"
            form="payout-schedule-form"
            disabled={!settings.data || saveSchedule.isPending}
            className={primaryClass}
          >
            {saveSchedule.isPending ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>

      {settings.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(settings.error, "We couldn't load your payout settings.")}</p>
          <button type="button" onClick={() => settings.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !settings.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading payout settings…
        </p>
      ) : (
        // Two columns from xl: below that the forms need the full width.
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_380px]">
          <div className="flex min-w-0 flex-col gap-5">
            <ScheduleForm
              key={resets}
              settings={settings.data}
              save={saveSchedule}
              onEdit={() => setSaved(false)}
              onSaved={() => {
                setResets((n) => n + 1);
                setSaved(true);
              }}
            />
            <LinkedAccount
              settings={settings.data}
              kind={kind}
              currency={bankCurrency}
              onKind={setKind}
              onCurrency={setBankCurrency}
            />
          </div>
          <div className="flex flex-col gap-5">
            <MobileMoney settings={settings.data} />
            <CurrencyAccounts settings={settings.data} onEditBankAccount={editBankAccount} />
          </div>
        </div>
      )}
    </>
  );
}

function ScheduleForm({
  settings,
  save,
  onEdit,
  onSaved,
}: {
  settings: Settings;
  save: ReturnType<typeof useSaveSchedule>;
  onEdit: () => void;
  onSaved: () => void;
}) {
  const today = useMe().today;
  const [schedule, setSchedule] = useState<ScheduleInput>(() => ({
    schedule: settings.schedule.schedule,
    payoutDay: settings.schedule.payoutDay,
    settlementCurrency: settings.schedule.settlementCurrency,
  }));

  function change(patch: Partial<ScheduleInput>) {
    setSchedule((s) => {
      const next = { ...s, ...patch };
      // A weekly payout day is 1–7; Friday is the backend's default.
      if (next.schedule === "WEEKLY" && next.payoutDay > 7) next.payoutDay = 5;
      return next;
    });
    onEdit();
  }

  return (
    <form
      id="payout-schedule-form"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(schedule, { onSuccess: onSaved });
      }}
      className={card}
    >
      <h2 className="text-lg font-semibold">Payout schedule</h2>
      <div role="group" aria-label="Payout frequency" className="mt-5 flex flex-wrap gap-2">
        {(Object.keys(scheduleLabel) as PayoutSchedule[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={schedule.schedule === f}
            onClick={() => change({ schedule: f })}
            className={segmentClass(schedule.schedule === f)}
          >
            {scheduleLabel[f]}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {schedule.schedule !== "DAILY" && (
          <Field id="payout-day" label="Payout day">
            <Select
              id="payout-day"
              value={schedule.payoutDay}
              onChange={(e) => change({ payoutDay: Number(e.target.value) })}
            >
              {schedule.schedule === "WEEKLY"
                ? weekdayNames.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))
                : monthDays.map((n) => (
                    <option key={n} value={n}>
                      Day {n} of the month
                    </option>
                  ))}
            </Select>
          </Field>
        )}
        <Field id="settlement-currency" label="Settlement currency">
          <Select
            id="settlement-currency"
            value={schedule.settlementCurrency}
            onChange={(e) => change({ settlementCurrency: e.target.value as Currency })}
          >
            {settings.currencyAccounts.map(({ currency }) => (
              <option key={currency} value={currency}>
                {currency} — {currencyName[currency]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="mt-5 text-sm text-muted">
        Next scheduled payout: {formatFullDate(nextPayoutDate(today, schedule.schedule, schedule.payoutDay))}.
      </p>
      {save.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save the payout schedule. Try again.")}
        </p>
      )}
    </form>
  );
}

function LinkedAccount({
  settings,
  kind,
  currency,
  onKind,
  onCurrency,
}: {
  settings: Settings;
  kind: PayoutAccount["method"];
  currency: Currency;
  onKind: (kind: PayoutAccount["method"]) => void;
  onCurrency: (currency: Currency) => void;
}) {
  const save = useSavePayoutAccount();
  // Bumped on Cancel and Update, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useSavedFlag();
  const wallet = settings.accounts.find((a) => a.method === "MOBILE_MONEY");

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Edit linked bank account</h2>
      <div role="group" aria-label="Account type" className="mt-5 flex flex-wrap gap-2">
        {(
          [
            ["BANK", "Bank account"],
            ["MOBILE_MONEY", "Mobile money"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => {
              onKind(k);
              setSaved(false);
            }}
            className={segmentClass(kind === k)}
          >
            {label}
          </button>
        ))}
      </div>

      {kind === "BANK" ? (
        <>
          <BankAccountForm
            key={`${currency}-${resets}`}
            settings={settings}
            currency={currency}
            onCurrency={(c) => {
              onCurrency(c);
              setSaved(false);
            }}
            onEdit={() => setSaved(false)}
            onSubmit={(input) =>
              save.mutate(
                { currency, input: { method: "BANK", ...input } },
                {
                  onSuccess: () => {
                    setResets((n) => n + 1);
                    setSaved(true);
                  },
                },
              )
            }
          />
          {save.error && (
            <p role="alert" className="mt-5 text-sm text-red-600">
              {errorMessage(save.error, "We couldn't update the account. Try again.")}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <p role="status" className="mr-auto text-sm text-success">
              {saved && "Account updated"}
            </p>
            <button
              type="button"
              onClick={() => {
                setResets((n) => n + 1);
                setSaved(false);
                save.reset();
              }}
              className={buttonClass}
            >
              Cancel
            </button>
            <button type="submit" form="linked-account-form" disabled={save.isPending} className={primaryClass}>
              {save.isPending ? "Updating…" : "Update account"}
            </button>
          </div>
        </>
      ) : wallet ? (
        <div className="mt-5 flex flex-col gap-3 text-[15px]">
          <p>
            {wallet.currency} payouts go to this wallet: {wallet.mobileProvider} ·{" "}
            {formatPhone(wallet.walletPhone ?? "")} · {wallet.accountHolder}
          </p>
          <Verification account={wallet} />
          <p className="text-sm text-muted">Change it under Mobile money option.</p>
        </div>
      ) : (
        <p className="mt-5 text-[15px] text-muted">
          No wallet linked yet. Link one under Mobile money option to receive NGN payouts there.
        </p>
      )}
    </section>
  );
}

function Verification({ account }: { account: PayoutAccount }) {
  return account.isVerified ? (
    <p className="text-sm font-medium text-success">Account verified</p>
  ) : (
    <p className="text-sm font-medium text-warning">Verification pending</p>
  );
}

type BankInput = { bankName: string; bankCode?: string; accountHolder: string; accountNumber: string };
type BankErrors = Partial<Record<"bank" | "holder" | "accountNumber", string>>;

function BankAccountForm({
  settings,
  currency,
  onCurrency,
  onEdit,
  onSubmit,
}: {
  settings: Settings;
  currency: Currency;
  onCurrency: (currency: Currency) => void;
  onEdit: () => void;
  onSubmit: (input: BankInput) => void;
}) {
  const account = settings.accounts.find((a) => a.currency === currency);
  const bankAccount = account?.method === "BANK" ? account : undefined;
  // NGN accounts are Nigerian: the bank comes from the provider's list (by code) and the holder's
  // name from the bank. Other currencies take a bank name and a typed holder.
  const nigerian = currency === "NGN";
  const banksQuery = useBanks();
  const [bank, setBank] = useState((nigerian ? bankAccount?.bankCode : bankAccount?.bankName) ?? "");
  // A new account is likely in the same name as the NGN one.
  const ngnHolder = settings.accounts.find((a) => a.currency === "NGN")?.accountHolder;
  const [holder, setHolder] = useState(account?.accountHolder ?? ngnHolder ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [errors, setErrors] = useState<BankErrors>({});
  const digits = accountNumber.replace(/\s/g, "");
  const lookup = useAccountName(nigerian ? bank : "", digits);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found: BankErrors = {};
    if (!bank) found.bank = "Choose a bank.";
    if (nigerian) {
      if (!/^\d{10}$/.test(digits)) found.accountNumber = "Enter the 10-digit account number.";
    } else {
      if (holder.trim().length < 2) found.holder = "Enter the account holder's name.";
      if (!/^\d{6,20}$/.test(digits)) found.accountNumber = "Enter the full account number: 6 to 20 digits.";
    }
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);
    if (nigerian) {
      // No name yet: the status line says it's being looked up, or why it wasn't found.
      if (!lookup.data) return;
      const name = banksQuery.data?.find((b) => b.code === bank)?.name ?? bankAccount?.bankName ?? "";
      onSubmit({ bankName: name, bankCode: bank, accountHolder: lookup.data.accountName, accountNumber: digits });
    } else {
      onSubmit({ bankName: bank, accountHolder: holder.trim(), accountNumber: digits });
    }
  }

  return (
    <form id="linked-account-form" noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
      {account?.method === "MOBILE_MONEY" && (
        <p className="text-sm text-muted">
          {currency} payouts go to a {account.mobileProvider} wallet now. Saving a bank account replaces it.
        </p>
      )}
      <Field id="bank" label="Bank" error={errors.bank}>
        <Select
          {...control("bank", errors.bank)}
          value={bank}
          disabled={nigerian && !banksQuery.data}
          onChange={(e) => {
            setBank(e.target.value);
            onEdit();
          }}
        >
          <option value="" disabled>
            {nigerian && banksQuery.isPending ? "Loading banks…" : "Select bank"}
          </option>
          {nigerian
            ? banksQuery.data?.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))
            : withSaved(banks, bankAccount?.bankName).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
        </Select>
        {nigerian && banksQuery.isError && (
          <p role="alert" className="mt-1.5 text-sm text-red-600">
            {errorMessage(banksQuery.error, "We couldn't load the list of banks.")}{" "}
            <button type="button" onClick={() => banksQuery.refetch()} className="font-medium underline">
              Try again
            </button>
          </p>
        )}
        {/* Accounts saved before the bank list have a name but no code. */}
        {nigerian && bankAccount && !bankAccount.bankCode && !bank && (
          <p className="mt-1.5 text-sm text-muted">Choose {bankAccount.bankName} from the list to save a change.</p>
        )}
      </Field>
      {!nigerian && (
        <Field id="account-holder" label="Account holder" error={errors.holder}>
          <input
            {...control("account-holder", errors.holder)}
            className={inputClass}
            autoComplete="organization"
            maxLength={150}
            value={holder}
            onChange={(e) => {
              setHolder(e.target.value);
              onEdit();
            }}
          />
        </Field>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="account-number" label="Account number" error={errors.accountNumber}>
          <input
            {...control("account-number", errors.accountNumber)}
            className={inputClass}
            inputMode="numeric"
            autoComplete="off"
            maxLength={nigerian ? 13 : 24} // the digits, with room for spaces
            placeholder={bankAccount?.accountNumberMasked ?? "Account number"}
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value);
              onEdit();
            }}
          />
          {/* BRDRS only sends back the last 4 digits, and needs the whole number to save. */}
          {bankAccount && !errors.accountNumber && (
            <p className="mt-1.5 text-sm text-muted">Enter the full number again to save a change.</p>
          )}
        </Field>
        <Field id="account-currency" label="Account currency">
          {/* Each currency has its own account, so switching loads that currency's account. */}
          <Select id="account-currency" value={currency} onChange={(e) => onCurrency(e.target.value as Currency)}>
            {settings.currencyAccounts.map(({ currency: c }) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {nigerian && <AccountName lookup={lookup} saved={bankAccount?.accountHolder} />}
      {bankAccount && <Verification account={bankAccount} />}
    </form>
  );
}

// The NGN account's holder, as the bank has it. Shown once the bank and number are filled in.
function AccountName({ lookup, saved }: { lookup: ReturnType<typeof useAccountName>; saved: string | undefined }) {
  const text = lookup.data
    ? `Account name: ${lookup.data.accountName}`
    : lookup.fetchStatus === "fetching"
      ? "Looking up the account name…"
      : lookup.isError
        ? errorMessage(lookup.error, "We couldn't find this account. Check the bank and number.")
        : saved
          ? `Account name: ${saved}`
          : "The account name comes from your bank once you enter the number.";
  return (
    <p role="status" className={`text-[15px] ${lookup.isError ? "text-red-600" : lookup.data || saved ? "" : "text-muted"}`}>
      {text}
    </p>
  );
}

type WalletErrors = Partial<Record<"provider" | "phone" | "holder", string>>;

// Mobile-money wallets are offered for NGN: a wallet becomes the NGN payout account.
function MobileMoney({ settings }: { settings: Settings }) {
  const save = useSavePayoutAccount();
  const ngn = settings.accounts.find((a) => a.currency === "NGN");
  const stored = ngn?.method === "MOBILE_MONEY" ? ngn : undefined;
  const [provider, setProvider] = useState(stored?.mobileProvider ?? "");
  const [phone, setPhone] = useState(stored?.walletPhone?.replace(/^\+234/, "") ?? ""); // the digits after +234
  const [holder, setHolder] = useState(stored?.accountHolder ?? ngn?.accountHolder ?? "");
  const [errors, setErrors] = useState<WalletErrors>({});
  const [saved, setSaved] = useSavedFlag();

  function edit<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      setSaved(false);
    };
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Drop spaces, and the leading 0 of a number written the local way (0812…).
    const digits = phone.replace(/\s/g, "").replace(/^0(?=\d{10}$)/, "");
    const found: WalletErrors = {};
    if (!provider) found.provider = "Choose a provider.";
    if (!/^\d{10}$/.test(digits)) found.phone = "Enter the 10 digits after +234.";
    if (holder.trim().length < 2) found.holder = "Enter the wallet holder's name.";
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);

    save.mutate(
      {
        currency: "NGN",
        input: { method: "MOBILE_MONEY", mobileProvider: provider, walletPhone: `+234${digits}`, accountHolder: holder.trim() },
      },
      {
        onSuccess: () => {
          setPhone(digits);
          setSaved(true);
        },
      },
    );
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Mobile money option</h2>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="wallet-provider" label="Provider" error={errors.provider}>
          <Select
            {...control("wallet-provider", errors.provider)}
            value={provider}
            onChange={(e) => edit(setProvider)(e.target.value)}
          >
            <option value="" disabled>
              Select provider
            </option>
            {withSaved(walletProviders, stored?.mobileProvider).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="wallet-phone" label="Wallet phone number" error={errors.phone}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px]" aria-hidden>
              +234
            </span>
            <input
              {...control("wallet-phone", errors.phone)}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              className={`${inputClass} pl-14`}
              value={phone}
              onChange={(e) => edit(setPhone)(e.target.value)}
            />
          </div>
        </Field>
        <Field id="wallet-holder" label="Wallet holder" error={errors.holder}>
          <input
            {...control("wallet-holder", errors.holder)}
            className={inputClass}
            maxLength={150}
            value={holder}
            onChange={(e) => edit(setHolder)(e.target.value)}
          />
        </Field>
        <Field id="wallet-currency" label="Currency">
          <Select id="wallet-currency" defaultValue="NGN">
            <option value="NGN">NGN</option>
          </Select>
        </Field>
        {save.error && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(save.error, "We couldn't link the wallet. Try again.")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={save.isPending} className={buttonClass}>
            {save.isPending ? "Saving…" : stored ? "Update wallet" : "Link mobile-money wallet"}
          </button>
          <p role="status" className="text-sm text-success">
            {saved && "Wallet saved"}
          </p>
        </div>
      </form>
      <p className="mt-5 text-sm text-muted">
        {stored
          ? "NGN payouts go to this wallet. Link a bank account for NGN to use that instead."
          : "Linking a wallet makes it your NGN payout account, in place of the NGN bank account."}
      </p>
    </section>
  );
}

function CurrencyAccounts({
  settings,
  onEditBankAccount,
}: {
  settings: Settings;
  onEditBankAccount: (currency: Currency) => void;
}) {
  const usd = settings.accounts.find((a) => a.currency === "USD");
  const unlink = useUnlinkPayoutAccount();
  const [confirming, setConfirming] = useState<Currency | null>(null);

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Currency accounts</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        {settings.currencyAccounts.map(({ currency }) => {
          const a = settings.accounts.find((x) => x.currency === currency);
          return (
            <div key={currency}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0">
                  {currency}:{" "}
                  {!a
                    ? "No linked account"
                    : a.method === "BANK"
                      ? `${a.bankName} · ${last4(a.accountNumberMasked)}`
                      : `${a.mobileProvider} wallet · ${last4(a.walletPhone)}`}
                  {a && !a.isVerified && <span className="text-warning"> · Verification pending</span>}
                </p>
                {a && confirming !== currency && (
                  <button
                    type="button"
                    disabled={unlink.isPending}
                    onClick={() => {
                      unlink.reset();
                      setConfirming(currency);
                    }}
                    className="shrink-0 text-sm text-muted hover:text-red-700 disabled:opacity-60"
                  >
                    Unlink<span className="sr-only"> {currency} account</span>
                  </button>
                )}
              </div>
              {a && confirming === currency && (
                <div role="alertdialog" aria-labelledby={`unlink-${currency}`} className="mt-3 rounded-md border border-line p-4">
                  <p id={`unlink-${currency}`} className="font-medium">
                    Unlink the {currency} {a.method === "BANK" ? "bank account" : "wallet"}?
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {currency} payouts wait until you link another account. Its details are deleted.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" autoFocus onClick={() => setConfirming(null)} className={buttonClass}>
                      Keep account
                    </button>
                    <button
                      type="button"
                      disabled={unlink.isPending}
                      onClick={() => unlink.mutate(currency, { onSuccess: () => setConfirming(null) })}
                      className="rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {unlink.isPending ? "Unlinking…" : "Unlink"}
                    </button>
                  </div>
                  {unlink.error && (
                    <p role="alert" className="mt-3 text-sm text-red-600">
                      {errorMessage(unlink.error, "We couldn't unlink the account. Try again.")}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => onEditBankAccount("USD")} className={`mt-5 ${buttonClass}`}>
        {usd ? "Edit USD bank account" : "Link USD bank account"}
      </button>
      <p className="mt-5 text-sm text-muted">{settings.note}</p>
    </section>
  );
}

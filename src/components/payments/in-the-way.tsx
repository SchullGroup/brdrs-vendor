"use client";

import { Btn, Notice, type Tone } from "@/kit/kit";
import { useCan } from "@/lib/api/me";
import { currencyName, usePayoutSettings, type Currency } from "@/lib/api/payments";
import { formatLongDate } from "@/lib/format";
import { LIVE } from "@/lib/live";

type InTheWay = { tone: Tone; title: string; text: string; then: string; fix?: "settings" | "us" };

/** What stops money in this currency from being sent, if anything. `then` says when it goes. The demo has nothing in the way. */
export function useInTheWay(currency: Currency | undefined): InTheWay | null {
  const settings = usePayoutSettings().data;
  if (!LIVE || !settings || !currency) return null;
  const hold = settings.holds?.filter((h) => !h.currency || h.currency === currency).sort((a, b) => Number(b.byStaff) - Number(a.byStaff))[0];
  const account = settings.accounts.find((a) => a.currency === currency);
  if (hold?.byStaff) return { tone: "warn", title: "We’ve put your payouts on hold", text: `${hold.reason.replace(/[.\s]*$/, "")}. Your money stays safe with us.`, then: "It goes out once the hold is lifted.", fix: "us" };
  if (hold) return { tone: "warn", title: "You’ve put your payouts on hold", text: "Nothing goes out until you start them again.", then: "It goes out once you start payouts again.", fix: "settings" };
  if (!account) return { tone: "warn", title: `Add an account for your ${currencyName[currency]}`, text: "We can’t send this money until we know where it goes.", then: "It goes out once you’ve added an account.", fix: "settings" };
  if (account.usableFrom) return { tone: "info", title: `Your new account can be paid from ${formatLongDate(account.usableFrom)}`, text: "We wait a few days after a change, in case it wasn’t you.", then: "It goes out once your new account is ready." };
  if (!account.isVerified) return { tone: "info", title: "We’re checking your payout account", text: "There’s nothing for you to do. We’ll tell you when it’s ready.", then: "It goes out once your account has been checked." };
  return null;
}

export function InTheWayNotice({ currency, here }: { currency: Currency | undefined; here?: boolean }) {
  const what = useInTheWay(currency), can = useCan();
  if (!what) return null;
  const settings = what.fix === "settings" && !here;
  return (
    <Notice
      tone={what.tone}
      title={what.title}
      actions={
        what.fix === "us" ? <Btn small kind="white" to="/help/contact?topic=payout">Contact us</Btn>
          : settings && can("ACCOUNT", "FULL") ? <Btn small kind="white" to="/payments/payout-settings">Open payout settings</Btn>
          : undefined
      }
    >
      {what.text}{settings && !can("ACCOUNT", "FULL") && " Ask the business owner to sort it out."}
    </Notice>
  );
}

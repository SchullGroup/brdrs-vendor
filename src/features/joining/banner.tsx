"use client";
import type { ReactNode } from "react";
import { Btn, Notice, Page, type Tone } from "@/kit/kit";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/api/me";
import { useBreak } from "@/features/selling/settings/store";
import { longDay } from "@/features/selling/lib";
import { findBusiness, useBusinesses, type Standing } from "./businesses";

/** What each state says across the top of the portal. Live businesses show nothing. */
const SAYS: Partial<Record<Standing, { tone: Tone; title: string; text: string; go: string }>> = {
  "under-review": { tone: "info", title: "We're reviewing {name}", text: "Keep drafting your listing. It goes live when you're approved.", go: "See what happens now" },
  resent: { tone: "info", title: "We're looking at your changes to {name}", text: "We'll email you when there's a decision.", go: "See where it is" },
  "action-needed": { tone: "warn", title: "{name} needs two things from you", text: "Fix them and send it again to carry on.", go: "Fix them" },
  approved: { tone: "good", title: "{name} is live", text: "Open your dates so people can book.", go: "See first-booking tips" },
  "not-approved": { tone: "bad", title: "We couldn't approve {name}", text: "See the reason, and what you can do.", go: "See the reason" },
  "appeal-sent": { tone: "info", title: "Your appeal for {name} is with us", text: "We'll email you when it's decided.", go: "See where it is" },
  "appeal-approved": { tone: "good", title: "Your appeal worked: {name} is live", text: "Open your dates so people can book.", go: "See the decision" },
  "appeal-declined": { tone: "bad", title: "Our answer on {name} is still no", text: "See the reason, and what would change it.", go: "See the decision" },
  paused: { tone: "bad", title: "{name} is paused", text: "New bookings and payouts are off until you send your new business registration.", go: "Sort it out" },
  "paused-sent": { tone: "warn", title: "{name} is still paused", text: "We're checking the certificate you sent.", go: "See where it is" },
  reinstated: { tone: "good", title: "{name} is open again", text: "Bookings and payouts are back on.", go: "See the details" },
  "payout-rejected": { tone: "bad", title: "We can't pay {name}", text: "Your bank turned the payment away. Guests can still book.", go: "Fix payout details" },
  "payout-checking": { tone: "info", title: "We're checking the new account for {name}", text: "Waiting money goes out once it's confirmed.", go: "See where it is" },
  "partner-more": { tone: "warn", title: "Payouts for {name} need one more document", text: "Our payment partner has a question for you.", go: "Answer it" },
};

export function Banner({ name, standing, id }: { name: string; standing: Standing; id?: string }): ReactNode {
  const s = SAYS[standing];
  return s ? <Notice tone={s.tone} title={s.title.replace("{name}", name)} actions={<Btn kind="soft" small to={`/status?${id ? `business=${id}` : `show=${standing}`}`}>{s.go}</Btn>}>{s.text}</Notice> : null;
}

/** For the portal layout: shows the open business's news on every page, except the page it links to. */
export function AccountBanner() {
  const me = useMe(), path = usePathname(), b = findBusiness(useBusinesses(), me.vendor.id), off = useBreak(me.vendor.id);
  // The owner's own pause. Not the same as BRDRS pausing the account.
  if (off && !/^\/(status|businesses|settings\/close)/.test(path)) return <Notice tone="warn" title={off.state === "paused" ? `You’ve paused ${me.vendor.name}` : `${me.vendor.name} is closing`} actions={me.staff.role === "OWNER" && <Btn kind="soft" small to="/settings/close">{off.state === "paused" ? "Turn it back on" : "See what happens now"}</Btn>}>{off.state === "paused" ? `Travellers can’t find or book you${off.until ? ` until ${longDay(off.until)}` : ""}. Bookings you already have still go ahead.` : "Your listings are hidden. We’ll send anything we owe you first."}</Notice>;
  // Those pages already say it themselves.
  return b && !/^\/(status|businesses)/.test(path) ? <Banner name={b.name} standing={b.standing} id={b.id} /> : null;
}

/** Every banner in one place, for reviewing. */
export function Banners() {
  return <Page title="Account banners" intro="What appears at the top of the portal for each state." narrow>{(Object.keys(SAYS) as Standing[]).map((s) => <Banner key={s} name="Hotel Marbella" standing={s} />)}</Page>;
}

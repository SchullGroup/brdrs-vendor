"use client";
import type { ReactNode } from "react";
import { Btn, Notice, Page, type Tone } from "@/kit/kit";
import { notFound, usePathname } from "next/navigation";
import { useMe } from "@/lib/api/me";
import { useBreak } from "@/features/selling/settings/store";
import { longDay } from "@/features/selling/lib";
import { LIVE } from "@/lib/live";
import { findBusiness, LOOK, useBusinesses, type Business, type Standing } from "./businesses";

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
  // The demo's story says what was wrong and what comes next. For real we only know where it stands.
  ...(LIVE && {
    draft: { tone: "info", title: "{name} hasn't been sent yet", text: "Your answers are saved. Finish them when you're ready.", go: "See what's left" },
    "under-review": { tone: "info", title: "We're reviewing {name}", text: "We'll email you when there's a decision.", go: "See what happens now" },
    "action-needed": { tone: "warn", title: "{name} needs something from you", text: "Fix it and send it again to carry on.", go: "Fix it" },
    approved: { tone: "good", title: "{name} is approved", text: "Add a listing and open your dates so people can book.", go: "See what's next" },
    "appeal-approved": { tone: "good", title: "Your appeal worked: {name} is approved", text: "Add a listing and open your dates so people can book.", go: "See the decision" },
    "appeal-declined": { tone: "bad", title: "Our answer on {name} is still no", text: "See the reason.", go: "See the decision" },
    paused: { tone: "bad", title: "BRDRS has paused {name}", text: "New bookings and payouts are off until this is sorted out.", go: "Sort it out" },
    "paused-sent": { tone: "warn", title: "{name} is still paused", text: "We're checking what you sent.", go: "See where it is" },
    "payout-rejected": { tone: "bad", title: "We can't pay {name}", text: "The bank sent the payment back. Guests can still book.", go: "Fix payout details" },
  } satisfies Partial<typeof SAYS>),
};

/** The front desk can't act on most of it, and money isn't theirs to see. "Open again" isn't true while the owner is on a break. */
export const hasNews = (b: Business) => (b.role !== "FRONT_DESK" || b.standing.startsWith("paused")) && !(b.off && LOOK[b.standing].tone === "good");

export function Banner({ name, standing, id, owner = true }: { name: string; standing: Standing; id?: string; /** Only an owner can answer a pause. */ owner?: boolean }): ReactNode {
  const s = SAYS[standing];
  return s ? <Notice tone={s.tone} title={s.title.replace("{name}", name)} actions={(owner || !standing.startsWith("paused")) && <Btn kind="soft" small to={`/status?${id ? `business=${id}` : `show=${standing}`}`}>{s.go}</Btn>}>{s.text}</Notice> : null;
}

/** The owner's own pause, or them closing it. Not the same as BRDRS pausing the account. */
const useOff = LIVE ? () => { const off = useMe().vendor.break; return off?.by === "VENDOR" ? off : undefined; } : () => useBreak(useMe().vendor.id);

/** For the portal layout: shows the open business's news on every page, except the page it links to. */
export function AccountBanner() {
  const me = useMe(), path = usePathname(), off = useOff(), b = findBusiness(useBusinesses(), me.vendor.id), owner = me.staff.role === "OWNER";
  if (off && !/^\/(status|businesses|settings\/close)/.test(path)) return <Notice tone="warn" title={off.state === "closing" ? `${me.vendor.name} is closing` : owner ? `You’ve paused ${me.vendor.name}` : `${me.vendor.name} is paused`} actions={owner && <Btn kind="soft" small to="/settings/close">{off.state === "paused" ? "Turn it back on" : "See what happens now"}</Btn>}>{off.state === "paused" ? `Travellers can’t find or book you${off.until ? ` until ${longDay(off.until)}` : ""}. Bookings you already have still go ahead.` : owner ? "Your listings are hidden. We’ll send anything we owe you first." : "Its listings are hidden. Bookings you already have still go ahead."}</Notice>;
  // Good news is for Overview. What needs doing, or explains why things are off sale, is on every page.
  if (!b || !hasNews(b) || (LIVE && path !== "/" && SAYS[b.standing]?.tone === "good")) return null;
  // Those pages already say it themselves.
  if (LIVE && b.standing === "payout-rejected" && path.startsWith("/payments")) return null;
  return !(LIVE ? /^\/(status|businesses|settings\/close|payments\/fix)/ : /^\/(status|businesses)/).test(path) ? <Banner name={b.name} standing={b.standing} id={b.id} owner={owner} /> : null;
}

/** Every banner in one place, for reviewing the demo. */
export function Banners() {
  if (LIVE) notFound();
  return <Page title="Account banners" intro="What appears at the top of the portal for each state." narrow>{(Object.keys(SAYS) as Standing[]).map((s) => <Banner key={s} name="Hotel Marbella" standing={s} />)}</Page>;
}

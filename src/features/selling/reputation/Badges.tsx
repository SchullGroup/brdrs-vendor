"use client";
import { useState } from "react";
import { Check, Download, Star } from "lucide-react";
import { Btn, Notice, Page, Pills } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { useReviews } from "@/lib/api/insights";
import { useCurrentBranch, useMe } from "@/lib/api/me";
import { useBranches } from "@/lib/api/branches";
import { saveFile } from "@/lib/csv";
import { firstName, month, plural, useShow } from "../lib";
import { CopyBox, Group, Ready } from "../ui";

type Look = "dark" | "light";
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const LOOKS: { id: Look; name: string }[] = [{ id: "dark", name: "Dark" }, { id: "light", name: "Light" }];

/** Things to put on their own website, door or menu. */
export function BadgesPage() {
  const show = useShow(), { vendor } = useMe(), branch = useCurrentBranch(), checked = useBranches().data?.find((b) => b.id === branch?.id)?.verificationStatus, verified = show !== "unverified" && (checked === undefined || checked === "APPROVED"), reviews = useReviews({ filter: "all", page: 1, limit: 20 }).data, best = reviews?.reviews.find((r) => r.rating === 5);
  const [look, setLook] = useState<Look>("dark"), [size, setSize] = useState<"small" | "wide">("wide"), [shape, setShape] = useState<"score" | "quotes">("quotes");
  // TODO(backend): real embed address. example.com on purpose, so nobody pastes this and sends data anywhere.
  const badge = `<a href="https://example.com/v/${slug(vendor.name)}">\n  <img src="https://example.com/badge/${size}-${look}.svg"\n    alt="${vendor.name} is verified on BRDRS" height="${size === "wide" ? 64 : 48}">\n</a>`;
  const widget = `<div data-brdrs-reviews="${slug(vendor.name)}"\n  data-style="${shape}" data-theme="${look}"></div>\n<script async src="https://example.com/widget.js"></script>`;
  const art = () => { const w = size === "wide" ? 300 : 170, bg = look === "dark" ? "#000" : "#fff", fg = look === "dark" ? "#fff" : "#000"; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="64" viewBox="0 0 ${w} 64"><rect width="${w}" height="64" rx="32" fill="${bg}"/><path d="M27 33l5 5 10-11" fill="none" stroke="${fg}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><text x="56" y="39" fill="${fg}" font-family="sans-serif" font-weight="700" font-size="18">${size === "wide" ? "Verified on BRDRS" : "Verified"}</text></svg>`; };
  return (
    <Ready what="your badges">
      <Page title="Badges and widget" intro="Show your BRDRS reviews on your own website, your menu or your front door." actions={<Pills label="Colour" value={look} onPick={setLook} items={LOOKS} />}>
        {!verified && <Notice tone="warn" title="Your badge is ready once you’re verified" actions={<Btn small kind="white" to="/listing/verification">Finish verification</Btn>}>The review widget works now. The badge switches on when your papers are approved.</Notice>}
        <Group title="Verified badge" note="It switches itself off if you stop being verified." action={<Pills label="Size" value={size} onPick={setSize} items={[{ id: "wide", name: "Wide" }, { id: "small", name: "Small" }]} />}>
          <div className="sell-embed" data-off={verified ? undefined : ""}>
            <div className="stage" data-look={look}><span className="sell-badge" data-look={look}><Check aria-hidden />{size === "wide" ? "Verified on BRDRS" : "Verified"}</span></div>
            <div className="code">{verified ? <><CopyBox tall label="Code for your website" text={badge} /><Btn small kind="soft" onClick={() => saveFile("brdrs-verified.svg", art(), "image/svg+xml")}><Download aria-hidden className="size-4" />Download for print</Btn></> : <p className="k-soft">You’ll get the code here.</p>}</div>
          </div>
        </Group>
        <Group title="Review widget" note="It updates by itself when you get a new review." action={<Pills label="Style" value={shape} onPick={setShape} items={[{ id: "quotes", name: "With a review" }, { id: "score", name: "Score only" }]} />}>
          <div className="sell-embed">
            <div className="stage" data-look={look}><div className="sell-widget" data-look={look}><b><Star aria-hidden />{reviews?.summary.average ?? "New"}</b><span>{reviews?.summary.count ? plural(reviews.summary.count, "review") : "No reviews yet"} on BRDRS</span>{shape === "quotes" && best && <p>“{best.comment.split(/(?<=[.!?]) /).at(-1)}”<small>{firstName(best.authorName)}, {month(best.createdAt)}</small></p>}</div></div>
            <div className="code"><CopyBox tall label="Code for your website" text={widget} /><p className="k-soft text-[15px]">Paste it where you want the reviews to show. If someone else runs your site, send them this. <KitLink className="sell-link" to="/help/article?id=widget">See how, step by step</KitLink></p></div>
          </div>
        </Group>
      </Page>
    </Ready>
  );
}

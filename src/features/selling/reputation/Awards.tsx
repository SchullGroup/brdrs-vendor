"use client";
import { Download } from "lucide-react";
import { Btn, Page, Timeline } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import { saveFile } from "@/lib/csv";
import { copy, useShow } from "../lib";
import { PICS } from "../photos";
import { Group, Photo, Ready, Split } from "../ui";

/* TODO(copy): the award's rules, dates and categories are not confirmed. Everything here is a placeholder. */
const STEPS = [{ title: "Guests review you all year", note: "Every business with verified reviews is looked at. There’s nothing to enter and nothing to pay.", state: "done" as const }, { title: "Our team makes a shortlist", note: "City by city: stays, restaurants and experiences.", state: "now" as const }, { title: "Winners are told first", note: "By email, before we announce it anywhere." }, { title: "The list goes live" }];
const art = (name: string, w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#000"/><text x="50%" y="45%" fill="#fff" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="${w / 12}">Best of Lagos</text><text x="50%" y="58%" fill="#fff" text-anchor="middle" font-family="sans-serif" font-size="${w / 24}">${name.replace(/[<>&]/g, "")}, sample</text></svg>`;
const KIT = [{ name: "Square post", note: "For Instagram and WhatsApp", w: 1080, h: 1080 }, { name: "Story", note: "For stories and status", w: 1080, h: 1920 }, { name: "Window sticker", note: "Print it at A5", w: 1748, h: 2480 }];

export function AwardsPage() {
  const won = useShow() === "won", { vendor } = useMe();
  return (
    <Ready what="awards">
      <Page title={won ? "You’re one of the Best of Lagos" : "Best of BRDRS"} intro={won ? "Guests put you there. Here’s everything you need to tell people." : "Once a year we name the places guests loved most in each city."}>
        <div className="sell-hero"><Photo src={PICS[won ? "palmPool" : "rooftopBar"]} /><div><h2>{won ? vendor.name : "This year’s list is being put together"}</h2><p>{won ? "Places to stay, Best of Lagos. Use the kit below on your website, your front door and your social pages." : "If you’re on it, you’ll hear from us first and find your winner’s kit on this page."}</p></div></div>
        {won ? (
          <Split aside={<Group title="Say it your way"><p className="k-soft leading-relaxed">“{vendor.name} is one of the Best of Lagos on BRDRS. Thank you to every guest who wrote about us.”</p><div className="k-acts mt-4"><Btn small kind="soft" onClick={async () => toast((await copy(`${vendor.name} is one of the Best of Lagos on BRDRS. Thank you to every guest who wrote about us.`)) ? "Copied" : "We couldn’t copy it. Select the text instead.")}>Copy caption</Btn></div></Group>}>
            <Group title="Your winner’s kit"><ul className="sell-docs">{KIT.map((k) => <li key={k.name} className="sell-doc"><div><b>{k.name}</b><small>{k.note}</small></div><Btn small kind="soft" onClick={() => saveFile(`best-of-${k.name.toLowerCase().replace(/ /g, "-")}.svg`, art(vendor.name, k.w, k.h), "image/svg+xml")}><Download aria-hidden className="size-4" />Download</Btn></li>)}</ul></Group>
            <Group title="Using it"><ul className="sell-tips"><li>Always show the year with it.</li><li>Use it for {vendor.name} only, not your other businesses.</li><li>Please don’t change the colours or crop it.</li></ul></Group>
          </Split>
        ) : (
          <Split even aside={<Group title="Give yourself the best chance"><ul className="sell-tips"><li>Ask every guest for a review, not only the happy ones.</li><li>Reply to the hard ones. Our team reads those too.</li><li>Keep your photos and prices up to date.</li></ul><div className="k-acts mt-5"><Btn to="/reputation/ask">Ask past guests</Btn></div></Group>}>
            <Group title="How winners are chosen"><Timeline items={STEPS} /></Group>
          </Split>
        )}
      </Page>
    </Ready>
  );
}

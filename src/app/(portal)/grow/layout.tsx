import { SectionTabs } from "@/components/shell/section-tabs";
import { LIVE } from "@/lib/live";

const tabs = [
  { href: "/grow", label: "Ideas" },
  { href: "/grow/promotions", label: "Promotions" },
  // BRDRS keeps member offers and boosts, but neither changes what travellers see yet.
  ...(LIVE ? [] : [{ href: "/grow/rewards", label: "Rewards" }, { href: "/grow/boost", label: "Boost" }]),
  { href: "/grow/marketing", label: "Ask BRDRS" },
];

export default function GrowLayout({ children }: LayoutProps<"/grow">) {
  return (
    <>
      <SectionTabs label="Grow" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

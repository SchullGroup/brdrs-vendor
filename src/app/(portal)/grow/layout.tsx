import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/grow", label: "Ideas" },
  { href: "/grow/promotions", label: "Promotions" },
  { href: "/grow/rewards", label: "Rewards" },
  { href: "/grow/boost", label: "Boost" },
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

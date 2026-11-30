import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/insights", label: "Trends", area: "PAYMENTS" as const },
  { href: "/insights/reviews", label: "Reviews" },
];

export default function InsightsLayout({ children }: LayoutProps<"/insights">) {
  return (
    <>
      <SectionTabs label="Insights" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

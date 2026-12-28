import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/reputation", label: "Reviews" },
  { href: "/reputation/ask", label: "Ask guests" },
  { href: "/reputation/badges", label: "Badges and widget" },
  { href: "/reputation/awards", label: "Awards" },
];

export default function ReputationLayout({ children }: LayoutProps<"/reputation">) {
  return (
    <>
      <SectionTabs label="Reviews" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

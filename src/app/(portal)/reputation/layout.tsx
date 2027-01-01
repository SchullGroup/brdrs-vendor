import { SectionTabs } from "@/components/shell/section-tabs";
import { LIVE } from "@/lib/live";

const tabs = [
  { href: "/reputation", label: "Reviews" },
  { href: "/reputation/ask", label: "Ask guests" },
  { href: "/reputation/badges", label: "Badges and widget" },
  { href: "/reputation/awards", label: "Awards" },
];

export default function ReputationLayout({ children }: LayoutProps<"/reputation">) {
  // BRDRS only has the reviews themselves so far.
  if (LIVE) return children;
  return (
    <>
      <SectionTabs label="Reviews" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

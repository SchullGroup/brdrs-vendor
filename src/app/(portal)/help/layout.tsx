import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/help", label: "Help centre" },
  { href: "/help/contact", label: "Contact us" },
  { href: "/help/academy", label: "Academy" },
];

export default function HelpLayout({ children }: LayoutProps<"/help">) {
  return (
    <>
      <SectionTabs label="Help" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

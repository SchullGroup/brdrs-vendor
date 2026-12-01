import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/settings", label: "Staff & permissions", area: "ACCOUNT" as const },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/support", label: "Support & agreement" },
];

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <>
      <SectionTabs label="Settings" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

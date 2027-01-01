import { SectionTabs } from "@/components/shell/section-tabs";
import { LIVE } from "@/lib/live";

const tabs = [
  { href: "/settings", label: "Team", area: "ACCOUNT" as const },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/connections", label: "Connections", area: LIVE ? "LISTING" as const : "ACCOUNT" as const, // connected, it's the listings' calendars, which managers look after
    also: ["/settings/api-keys"] },
  { href: "/settings/support", label: "Support and agreement" },
  { href: "/settings/close", label: "Pause or close", area: "ACCOUNT" as const },
];

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <>
      <SectionTabs label="Settings" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/bookings", label: "Bookings" },
  { href: "/bookings/requests", label: "Requests", also: ["/bookings/request"] },
  { href: "/bookings/availability", label: "Availability" },
  { href: "/bookings/policies", label: "Policies and messages" },
];

export default function BookingsLayout({ children }: LayoutProps<"/bookings">) {
  return (
    <>
      <SectionTabs label="Bookings" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </>
  );
}

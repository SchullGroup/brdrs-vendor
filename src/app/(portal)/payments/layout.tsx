import { Restricted } from "@/components/shell/access";
import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/payments", label: "Transactions" },
  { href: "/payments/payouts", label: "Payouts" },
  { href: "/payments/payout-settings", label: "Payout settings" },
  { href: "/payments/refunds", label: "Refunds & disputes" },
  { href: "/payments/reports", label: "Reports" },
];

export default function PaymentsLayout({ children }: LayoutProps<"/payments">) {
  return (
    <Restricted area="PAYMENTS">
      <SectionTabs label="Payments" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </Restricted>
  );
}

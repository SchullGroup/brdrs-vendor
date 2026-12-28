import { Restricted } from "@/components/shell/access";
import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/payments/earnings", label: "Earnings" },
  { href: "/payments", label: "Transactions" },
  { href: "/payments/payouts", label: "Payouts", also: ["/payments/payout-settings", "/payments/fix"] },
  { href: "/payments/statements", label: "Statements", also: ["/payments/reports"] },
  { href: "/payments/refunds", label: "Refunds" },
  { href: "/payments/disputes", label: "Disputes", also: ["/payments/dispute"] },
];

export default function PaymentsLayout({ children }: LayoutProps<"/payments">) {
  return (
    <Restricted area="PAYMENTS">
      <SectionTabs label="Payments" tabs={tabs} />
      <div className="mt-7">{children}</div>
    </Restricted>
  );
}

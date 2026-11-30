import { PayoutSettings } from "@/components/payments/payout-settings";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="ACCOUNT" min="FULL">
      <PayoutSettings />
    </ViewOnly>
  );
}

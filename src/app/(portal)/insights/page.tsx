import { Insights } from "@/components/insights/insights";
import { Restricted } from "@/components/shell/access";

export default function Page() {
  return (
    <Restricted area="PAYMENTS">
      <Insights />
    </Restricted>
  );
}

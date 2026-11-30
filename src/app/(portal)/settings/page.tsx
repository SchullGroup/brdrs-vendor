import { Staff } from "@/components/settings/staff";
import { Restricted } from "@/components/shell/access";

export default function Page() {
  return (
    <Restricted area="ACCOUNT">
      <Staff />
    </Restricted>
  );
}

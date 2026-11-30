import { Policies } from "@/components/bookings/policies";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Policies />
    </ViewOnly>
  );
}

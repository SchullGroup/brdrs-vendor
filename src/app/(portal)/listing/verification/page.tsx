import { Verification } from "@/components/listing/verification";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Verification />
    </ViewOnly>
  );
}

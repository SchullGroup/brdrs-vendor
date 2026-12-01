import { OfferingEditor } from "@/components/listing/offering-form";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <OfferingEditor item={null} />
    </ViewOnly>
  );
}

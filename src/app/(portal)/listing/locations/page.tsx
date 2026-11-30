import { Locations } from "@/components/listing/locations";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Locations />
    </ViewOnly>
  );
}

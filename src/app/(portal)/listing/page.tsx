import { Profile } from "@/components/listing/profile";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Profile />
    </ViewOnly>
  );
}

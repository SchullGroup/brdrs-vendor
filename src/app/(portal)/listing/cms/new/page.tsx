import { Suspense } from "react";
import { NewCmsItem } from "@/components/listing/cms-form";
import { ViewOnly } from "@/components/shell/access";

// The world and category are search params, read on the client.
export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Suspense fallback={null}>
        <NewCmsItem />
      </Suspense>
    </ViewOnly>
  );
}

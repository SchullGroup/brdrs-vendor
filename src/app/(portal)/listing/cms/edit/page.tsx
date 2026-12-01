import { Suspense } from "react";
import { EditCmsItem } from "@/components/listing/cms-form";
import { ViewOnly } from "@/components/shell/access";

// The id is a search param, not a [id] segment: a dynamic segment would make the shell's
// usePathname() runtime data on this route (docs: functions/use-pathname, Cache Components).
export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <Suspense fallback={null}>
        <EditCmsItem />
      </Suspense>
    </ViewOnly>
  );
}

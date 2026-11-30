import { Suspense } from "react";
import { EditOffering } from "@/components/listing/offering-form";

// The id is a search param, not a [id] segment: a dynamic segment would make the shell's
// usePathname() runtime data on this route (docs: functions/use-pathname, Cache Components).
export default function Page() {
  return (
    <Suspense fallback={null}>
      <EditOffering />
    </Suspense>
  );
}

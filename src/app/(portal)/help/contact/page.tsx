import { Suspense } from "react";
import { ContactPage } from "@/features/selling/help/Contact";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ContactPage />
    </Suspense>
  );
}

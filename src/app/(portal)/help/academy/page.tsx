import { Suspense } from "react";
import { AcademyPage } from "@/features/selling/help/Academy";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AcademyPage />
    </Suspense>
  );
}

import { Suspense } from "react";
import { CalendarPage } from "@/features/selling/listings/Calendar";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CalendarPage />
    </Suspense>
  );
}

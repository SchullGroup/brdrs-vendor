import { Suspense } from "react";
import { Welcome } from "@/features/joining/welcome";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Welcome />
    </Suspense>
  );
}

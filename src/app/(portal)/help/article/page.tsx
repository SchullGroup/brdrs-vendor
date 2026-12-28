import { Suspense } from "react";
import { ArticlePage } from "@/features/selling/help/Centre";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ArticlePage />
    </Suspense>
  );
}

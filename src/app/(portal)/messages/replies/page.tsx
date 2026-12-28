import { Suspense } from "react";
import { RepliesPage } from "@/features/selling/messages/Replies";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RepliesPage />
    </Suspense>
  );
}

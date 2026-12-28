import { Suspense } from "react";
import { MessagesPage } from "@/features/selling/messages/Inbox";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MessagesPage />
    </Suspense>
  );
}

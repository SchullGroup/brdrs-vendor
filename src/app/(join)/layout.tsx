import type { Metadata } from "next";
import { Toasts } from "@/kit/kit";

// Private links open these pages, so their addresses go to nobody else.
export const metadata: Metadata = { title: "List your business · BRDRS", description: "Tell BRDRS about your hotel, restaurant, tours, events or shop.", referrer: "no-referrer" };

// Joining happens before there is a portal to show, so there's no sidebar and no sign-in here.
export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="j-root k-canvas">
      {children}
      <Toasts />
    </div>
  );
}

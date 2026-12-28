import { notFound } from "next/navigation";
import { screens as joining } from "@/features/joining/screens";
import { screens as selling } from "@/features/selling/screens";
import { Screens } from "@/kit/Screens";

// Development only: every new screen in one place, for reviewing.
export default function ScreensPage() {
  if (process.env.NODE_ENV !== "development" && process.env.NEXT_PUBLIC_DEMO !== "1") notFound();
  return <Screens areas={[{ name: "Joining and account status", screens: joining }, { name: "Selling and growing", screens: selling }]} />;
}
